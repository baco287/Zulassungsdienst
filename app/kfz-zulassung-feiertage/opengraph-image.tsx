import { createOgImage, ogContentType, ogSize } from "@/lib/og";
import { SONDERZEIT } from "@/lib/servicezeit";

export const dynamic = "force-static";
export const size = ogSize;
export const contentType = ogContentType;

export default function OgImage() {
  return createOgImage({
    kicker: SONDERZEIT ? `${SONDERZEIT.vonText} bis ${SONDERZEIT.bisText}` : "Über die Feiertage",
    title: "Kfz-Zulassung über die Feiertage, rund um die Uhr",
    subtitle: "Auch an Heiligabend, Silvester und Neujahr. Online, ohne Behördentermin.",
  });
}
