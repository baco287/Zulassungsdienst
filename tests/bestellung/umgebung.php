<?php
/**
 * Testumgebung der Bestellstrecke: kopiert public/api/ in einen Wegwerf-Ordner, startet darin den
 * eingebauten PHP-Server und daneben ein nachgestelltes Stripe. E-Mails landen als Dateien.
 * Kein Netz, keine echten Schlüssel, kein Geld.
 */
declare(strict_types=1);

final class Umgebung
{
    public string $wurzel;
    public string $api;
    public string $post;
    public string $daten;
    /** @var list<resource> */
    private array $prozesse = [];
    public const WEBHOOK = 'whsec_testgeheimnis123';

    /** @param string|null $webordner fertiger Export (out/) statt nur der Schnittstellen, für Browsertests */
    public function __construct(private int $port = 8931, private int $stripePort = 8932, ?string $webordner = null)
    {
        $projekt = dirname(__DIR__, 2);
        $this->wurzel = sys_get_temp_dir() . '/kzp-bestellung-' . bin2hex(random_bytes(5));
        $web = $this->wurzel . '/web';
        $this->api = $web . '/api';
        $this->post = $this->wurzel . '/post';
        $this->daten = $this->wurzel . '/daten';
        foreach ([$web, $this->post, $this->daten] as $o) {
            mkdir($o, 0700, true);
        }
        self::kopiere($webordner ?? $projekt . '/public/api', $webordner !== null ? $web : $this->api);
        if ($webordner !== null) {
            self::kopiere($projekt . '/public/api', $this->api); // immer der aktuelle Stand
        }
        copy($projekt . '/config/preise.json', $this->api . '/preise.json');
        $this->stripeZugang(true);
        file_put_contents($this->api . '/mail-zugang.php', "<?php return ['user' => 'formular@example.test', 'pass' => 'nur-ein-test'];");
        $this->starte($this->stripePort, [__DIR__ . '/stripe-nachbau.php'], ['STRIPE_NACHBAU_DATEI' => $this->wurzel . '/stripe.json']);
        $this->starte($this->port, ['-t', $web], [
            'KZP_TEST_STRIPE'   => 'http://127.0.0.1:' . $this->stripePort . '/v1/',
            'KZP_TEST_POST'     => $this->post,
            'KZP_ZAHLUNG_DIR'   => $this->daten,
            'KZP_ANALYTICS_DIR' => $this->wurzel . '/analyse',
        ]);
        register_shutdown_function([$this, 'beenden']);
    }

    public function stripeZugang(bool $an, string $secret = 'sk_test_nachbau123'): void
    {
        $datei = $this->api . '/stripe-zugang.php';
        $an ? file_put_contents($datei, '<?php return ' . var_export(['secret' => $secret, 'webhook' => self::WEBHOOK], true) . ';') : @unlink($datei);
    }

    private static function kopiere(string $von, string $nach): void
    {
        if (!is_dir($nach)) {
            mkdir($nach, 0700, true);
        }
        foreach (new FilesystemIterator($von, FilesystemIterator::SKIP_DOTS) as $e) {
            $e->isDir() ? self::kopiere($e->getPathname(), $nach . '/' . $e->getFilename()) : copy($e->getPathname(), $nach . '/' . $e->getFilename());
        }
    }

    private function starte(int $port, array $was, array $umgebung): void
    {
        $p = proc_open([PHP_BINARY, '-d', 'opcache.enable=0', '-S', '127.0.0.1:' . $port, ...$was],
            [['file', '/dev/null', 'r'], ['file', $this->wurzel . '/server-' . $port . '.log', 'a'], ['file', $this->wurzel . '/server-' . $port . '.log', 'a']],
            $rohre, null, $umgebung + getenv());
        $this->prozesse[] = $p;
        for ($i = 0; $i < 60; $i++) {
            if ($s = @fsockopen('127.0.0.1', $port, $n, $t, 0.2)) {
                fclose($s);
                return;
            }
            usleep(100000);
        }
        throw new RuntimeException('Testserver auf Port ' . $port . ' startet nicht');
    }

    public function beenden(): void
    {
        foreach ($this->prozesse as $p) {
            if (is_resource($p)) {
                proc_terminate($p);
                proc_close($p);
            }
        }
        $this->prozesse = [];
        if (is_dir($this->wurzel)) {
            $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($this->wurzel, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($it as $d) {
                $d->isDir() ? @rmdir($d->getPathname()) : @unlink($d->getPathname());
            }
            @rmdir($this->wurzel);
        }
        $this->drosselLeeren();
    }

    /** Die Formulardrossel zählt je IP in einer Temp-Datei; für Tests zurücksetzen. */
    public function drosselLeeren(): void
    {
        @unlink(sys_get_temp_dir() . '/kzp-rate-' . hash('sha256', '127.0.0.1') . '.txt');
    }

    /** @return array{0:int,1:array} */
    public function sende(string $pfad, array|string $felder, array $kopf = []): array
    {
        $this->drosselLeeren();
        $ch = curl_init('http://127.0.0.1:' . $this->port . $pfad);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_POSTFIELDS => $felder, CURLOPT_HTTPHEADER => $kopf, CURLOPT_TIMEOUT => 20]);
        $roh = (string) curl_exec($ch);
        return [(int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE), json_decode($roh, true) ?? ['roh' => $roh]];
    }

    /** @return array{0:int,1:array} */
    public function hole(string $pfad, array $kopf = []): array
    {
        $ch = curl_init('http://127.0.0.1:' . $this->port . $pfad);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $kopf, CURLOPT_TIMEOUT => 20]);
        $roh = (string) curl_exec($ch);
        return [(int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE), json_decode($roh, true) ?? ['roh' => $roh]];
    }

    public function stripe(string $abfrage): array
    {
        return json_decode((string) file_get_contents('http://127.0.0.1:' . $this->stripePort . '/_steuer?' . $abfrage), true);
    }

    /** Signierte Meldung wie von Stripe. @return array{0:int,1:array} */
    public function melde(string $typ, array $objekt, string $id = '', bool $live = true, string $geheimnis = self::WEBHOOK): array
    {
        $inhalt = json_encode(['id' => $id !== '' ? $id : 'evt_' . bin2hex(random_bytes(8)), 'type' => $typ, 'livemode' => $live, 'data' => ['object' => $objekt]]);
        $t = time();
        return $this->sende('/api/stripe-webhook.php', $inhalt, [
            'Content-Type: application/json', 'Stripe-Signature: t=' . $t . ',v1=' . hash_hmac('sha256', $t . '.' . $inhalt, $geheimnis),
        ]);
    }

    /** Alle seit dem letzten Aufruf „versendeten“ Nachrichten. @return list<array{an:string,betreff:string,text:string,html:string,roh:string}> */
    public function post(): array
    {
        $liste = [];
        $dateien = glob($this->post . '/*.eml') ?: [];
        sort($dateien);
        foreach ($dateien as $d) {
            $roh = (string) file_get_contents($d);
            unlink($d);
            preg_match('/^X-Test-An: (.*)\r$/m', $roh, $an);
            preg_match('/^Subject: (.*)\r$/m', $roh, $b);
            $teil = static fn (string $typ): string => preg_match('~Content-Type: ' . $typ . '; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)~', $roh, $m) === 1 ? (string) base64_decode($m[1]) : '';
            $liste[] = ['an' => trim($an[1] ?? ''), 'betreff' => mb_decode_mimeheader($b[1] ?? ''), 'text' => $teil('text/plain'), 'html' => $teil('text/html'), 'roh' => $roh];
        }
        return $liste;
    }
}
