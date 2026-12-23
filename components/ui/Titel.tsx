/** Überschriftentext, in dem „Kfz-Zulassung“ und „KFZ-Zulassungsprofis“ am Bindestrich nicht umbrechen. */
export default function Titel({ text }: { text: string }) {
  return (
    <>
      {text.split(/((?:i-Kfz(?:-[A-Za-zäöüÄÖÜß]{3,10})?|K(?:fz|FZ)-[A-Za-zäöüÄÖÜß]{3,17}))(?![A-Za-zäöüß])/).map((teil, i) =>
        i % 2 ? (
          <span key={i} className={teil.length > 15 ? "min-[400px]:whitespace-nowrap" : "whitespace-nowrap"}>
            {teil}
          </span>
        ) : (
          teil
        )
      )}
    </>
  );
}
