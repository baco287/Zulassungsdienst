'use strict';
const test = require('node:test');
const assert = require('node:assert');
const indexnow = require('../lib/indexnow');

const cfg = (key) => ({ base: 'https://kfz-zulassungsprofis.de', indexnow: { key, endpoint: 'https://api.indexnow.org/indexnow' } });
const seite = (o) => ({ status: 200, indexable: true, changed: false, ...o });
const B = 'https://kfz-zulassungsprofis.de';

test('IndexNow ist ohne gültigen Schlüssel aus', async () => {
  assert.strictEqual(indexnow.eingeschaltet(cfg('')), false);
  assert.strictEqual(indexnow.eingeschaltet(cfg('kurz')), false);
  assert.strictEqual(indexnow.eingeschaltet(cfg('mit leerzeichen 1234')), false);
  assert.strictEqual(indexnow.eingeschaltet({}), false);
  assert.strictEqual(indexnow.eingeschaltet(cfg('a1b2c3d4e5f60718293a4b5c6d7e8f90')), true);
  let aufrufe = 0;
  const r = await indexnow.sende([B + '/preise/'], cfg(''), async () => { aufrufe++; return { status: 200 }; });
  assert.deepStrictEqual(r, { gesendet: 0, grund: 'aus' });
  assert.strictEqual(aufrufe, 0);
});

test('Auswahl: nur neue und geänderte indexierbare Seiten, nie ohne Vergleichsbasis', () => {
  const crawl = { pages: new Map([
    [B + '/', seite({})],
    [B + '/preise/', seite({ changed: true })],
    [B + '/ratgeber/neu/', seite({})],
    [B + '/kennzeichen/ab/', seite({ indexable: false, changed: true })],
    [B + '/weg/', seite({ status: 404, indexable: false })],
    [B + '/zulassungsstelle/x/', seite({})],
  ]) };
  const prev = { pages: { [B + '/']: { status: 200, indexable: true }, [B + '/preise/']: { status: 200, indexable: true }, [B + '/kennzeichen/ab/']: { status: 200, indexable: false }, [B + '/zulassungsstelle/x/']: { status: 200, indexable: false } } };
  assert.deepStrictEqual(indexnow.auswahl(crawl, prev), [B + '/preise/', B + '/ratgeber/neu/', B + '/zulassungsstelle/x/']);
  assert.deepStrictEqual(indexnow.auswahl(crawl, null), []);
  assert.deepStrictEqual(indexnow.auswahl(crawl, {}), []);
});

test('Senden: richtige Meldung, fremde Hosts bleiben draußen, Fehler brechen nichts ab', async () => {
  const key = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  let gesehen = null;
  const ok = await indexnow.sende([B + '/preise/', 'https://fremd.example/x/'], cfg(key), async (url, opt) => { gesehen = { url, opt }; return { status: 202 }; });
  assert.deepStrictEqual(ok, { gesendet: 1, status: 202 });
  assert.strictEqual(gesehen.url, 'https://api.indexnow.org/indexnow');
  assert.strictEqual(gesehen.opt.method, 'POST');
  assert.deepStrictEqual(JSON.parse(gesehen.opt.body), { host: 'kfz-zulassungsprofis.de', key, keyLocation: `${B}/${key}.txt`, urlList: [B + '/preise/'] });
  assert.deepStrictEqual(await indexnow.sende([], cfg(key), async () => ({ status: 200 })), { gesendet: 0, grund: 'nichts geändert' });
  assert.deepStrictEqual(await indexnow.sende([B + '/'], cfg(key), async () => ({ status: 403 })), { gesendet: 0, status: 403, grund: 'Antwort 403' });
  assert.deepStrictEqual(await indexnow.sende([B + '/'], cfg(key), async () => { throw new Error('netz'); }), { gesendet: 0, grund: 'nicht erreichbar' });
});
