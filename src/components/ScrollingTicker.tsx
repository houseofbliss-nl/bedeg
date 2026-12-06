/*
 * Bandeau défilant (ticker) façon auvaper — transposé de la source (06/12,
 * `multi-scroll-banner` « Sydney Delivery / Faster Express / 1-3 Days ») :
 * bande plein largeur, textes Poppins 600 qui défilent en continu, séparés
 * par un fin trait, pause au survol. Fond sombre #2C2C2C chez auvaper → chez
 * nous fond noir #0B0B0F + texte OR #FFC72C (règle : orange→or).
 * Contenu 100 % à nous et véridique (aucun texte auvaper repris).
 */

const ITEMS = [
  "Courier delivery — usually 30 min–2 hrs",
  "Pay with crypto and save 15%",
  "Minimum order: A$100",
  "100% authentic products only",
  "PayID, bank transfer & crypto accepted",
];

const SEPARATOR = (
  <svg
    className="flex-shrink-0 text-[#FFC72C] mx-5"
    width="50"
    height="2"
    viewBox="0 0 50 2"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden
  >
    <line y1="1" x2="50" y2="1" stroke="currentColor" strokeWidth="2" />
  </svg>
);

function TickerRow() {
  return (
    <div className="flex items-center whitespace-nowrap">
      {ITEMS.map((text) => (
        <span key={text} className="flex items-center">
          <span className="text-[20px] md:text-[22px] font-semibold leading-none text-[#FFC72C]">
            {text}
          </span>
          {SEPARATOR}
        </span>
      ))}
    </div>
  );
}

export function ScrollingTicker() {
  return (
    <section
      aria-hidden
      className="vl-ticker-wrap bg-[#0B0B0F] border-y border-[#26262E] py-3 md:py-3.5 overflow-hidden select-none"
    >
      <div className="vl-ticker-track flex w-max">
        <TickerRow />
        <TickerRow />
      </div>
    </section>
  );
}
