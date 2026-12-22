const MARQUEE_ITEMS = [
  "DECODE ANY LABEL",
  "NO CAP JUST FACTS",
  "HIDDEN SUGARS EXPOSED",
  "ALLERGEN ALERTS",
  "E-NUMBERS DECODED",
  "PLAIN-ENGLISH RESULTS",
];

export function Marquee() {
  const text = MARQUEE_ITEMS.map((item) => `${item} ★`).join(" ");

  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        <span>{text}&nbsp;</span>
        <span>{text}&nbsp;</span>
      </div>
    </div>
  );
}
