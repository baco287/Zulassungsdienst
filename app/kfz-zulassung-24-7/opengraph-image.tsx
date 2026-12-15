import { createOgImage, ogContentType, ogSize } from "@/lib/og";

export const dynamic = "force-static";
export const size = ogSize;
export const contentType = ogContentType;

export default function OgImage() {
  return createOgImage({
    kicker: "24/7 online",
    title: "Kfz-Zulassung rund um die Uhr beauftragen",
    subtitle: "Abends, nachts und am Wochenende. Ohne Termin, zum Festpreis.",
  });
}
