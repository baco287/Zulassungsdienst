import { createOgImage, ogContentType, ogSize } from "@/lib/og";

export const dynamic = "force-static";
export const size = ogSize;
export const contentType = ogContentType;

export default function OgImage() {
  return createOgImage({
    kicker: "Kostenloses Tool",
    title: "Zulassungs-Check: Unterlagen und i-Kfz",
    subtitle: "Passender Vorgang, Unterlagen für Ihren Fall und ob es selbst online geht – in wenigen Fragen.",
  });
}
