// Prices are quoted per kWh. Power measurements and the physical exchange use MW.
export const priceZones = ["se1","se2","se3","se4","no4","no3","no1","fi","dk1","dk2","de_lu","pl","lt"];
const swedishZones = ["se1","se2","se3","se4"];
export const marketIds = [
  ...priceZones.map(zone => "price_" + zone),
  "sweden_generation", "sweden_consumption", "sweden_power_balance",
];
const priceFormat = new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const smallPriceFormat = new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

function numeric(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function readPrice(entity) {
  if (entity?.attributes?.unit_of_measurement !== "SEK/kWh") return null;
  return numeric(entity.state);
}

export function priceText(value) {
  if (!Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < .00005) return value < 0 ? "≈−0,00" : "≈0,00";
  return Math.abs(value) < .005 ? smallPriceFormat.format(value) : priceFormat.format(value);
}

export const domesticPanel = `
  <section class="domestic" aria-labelledby="power-title">
    <h2 id="power-title">Sveriges effektbalans</h2>
    <p class="source-note">Senast rapporterat · <a href="https://energy-charts.info/" target="_blank" rel="noopener noreferrer">Fraunhofer ISE, Energy-Charts</a></p>
    <button class="power-reading" id="power-history" type="button" disabled>
      <span class="power-kind" id="power-kind">Produktion − förbrukning</span>
      <span class="power-amount"><strong id="power-difference"></strong><span>MW</span><span class="history-link" aria-hidden="true">↗</span></span>
    </button>
    <p class="period" id="power-period"></p>
    <div class="domestic-meters">
      <div><p title="Nettoproduktion till det allmänna elnätet">Nettoproduktion</p><strong id="generation"></strong><small id="generation-period"></small></div>
      <div><p title="Total last">Förbrukning</p><strong id="consumption"></strong><small id="consumption-period"></small></div>
    </div>
    <div class="deficit-history"><div><p>Underskott senaste 24 h</p><strong id="deficit-duration"></strong></div><small id="deficit-coverage"></small></div>
  </section>`;

export const spotPanel = `
  <section class="spot-panel" aria-labelledby="spot-title">
    <div class="spot-head"><div><h2 id="spot-title">Spotpris</h2><p class="spot-unit">Nord Pool · kr/kWh exkl. moms</p></div>
      <div class="price-zones" id="price-zones" role="group" aria-label="Elområde för prisstatistik">
        ${swedishZones.map(zone => `<button type="button" data-zone="${zone}">${zone.toUpperCase()}</button>`).join("")}
      </div>
    </div>
    <div class="spot-stats">
      <div class="spot-now"><p>Aktuellt</p><strong id="price-current"></strong></div>
      <div><p>Dygnslägsta</p><strong id="price-min"></strong><small id="price-min-time"></small></div>
      <div><p>Dygnsmedel</p><strong id="price-mean"></strong></div>
      <div><p>Dygnshögsta</p><strong id="price-max"></strong><small id="price-max-time"></small></div>
    </div>
    <div class="spot-foot"><p class="period price-time" id="price-period"></p><p id="price-lowest"></p></div>
  </section>`;

function duration(minutes) {
  const hours = Math.floor(minutes / 60), remainder = minutes % 60;
  return [hours ? hours + " h" : "", remainder || !hours ? remainder + " min" : ""].filter(Boolean).join(" ");
}

export function paintDomestic(card, readMW, formatMW) {
  const el = card.el;
  const balance = card.byId.sweden_power_balance;
  const mw = readMW(balance);
  const interval = card.periodText(balance);
  const kind = mw === null ? "Produktion − förbrukning" : mw === 0 ? "Produktion och förbrukning i balans"
    : mw > 0 ? "Produktionsöverskott" : "Produktionsunderskott";
  const signed = mw === null ? "—" : (mw < 0 ? "−" : mw > 0 ? "+" : "") + formatMW(mw);
  el["power-kind"].textContent = kind;
  el["power-difference"].textContent = signed;
  el["power-period"].textContent = mw === null
    ? "Väntar på produktion och förbrukning för samma intervall."
    : interval;
  const history = el["power-history"];
  history.disabled = card.config.demo === true || !balance;
  history.title = history.disabled ? "" : "Visa historik för produktion minus förbrukning";
  history.setAttribute("aria-label", [kind, signed + " MW", interval, history.title].filter(Boolean).join(", "));
  for (const key of ["generation", "consumption"]) {
    const entity = card.byId["sweden_" + key];
    const value = readMW(entity);
    el[key].textContent = value === null ? "—" : formatMW(value) + " MW";
    const time = value === null ? "" : card.periodText(entity);
    const ownInterval = mw === null || interval !== time;
    el[key + "-period"].textContent = ownInterval ? time : "";
  }
  const deficit = balance?.attributes?.deficit_minutes_24h;
  const covered = balance?.attributes?.covered_minutes_24h;
  const end = Date.parse(balance?.attributes?.interval_end);
  const hasHistory = mw !== null && Number.isInteger(deficit) && Number.isInteger(covered) &&
    deficit >= 0 && deficit <= covered && covered > 0 && covered <= 1440 && Number.isFinite(end);
  el["deficit-duration"].textContent = hasHistory ? duration(deficit) : "—";
  el["deficit-coverage"].textContent = hasHistory
    ? "Av " + duration(covered) + " med mätdata, t.o.m. " + card.day.format(end) + " " + card.clock.format(end)
    : "Mätunderlag saknas";
}

export function paintPrices(card) {
  const el = card.el;
  const entity = card.byId["price_" + card.priceZone];
  const attr = entity?.attributes ?? {};
  const current = readPrice(entity);
  const complete = current !== null && attr.day_complete === true;
  for (const button of el["price-zones"].children) {
    button.setAttribute("aria-pressed", String(button.dataset.zone === card.priceZone));
  }
  el["price-current"].textContent = priceText(current);
  for (const key of ["min","mean","max"]) {
    const reading = complete ? numeric(attr["day_" + key]) : null;
    el["price-" + key].textContent = priceText(reading);
    if (key !== "mean") {
      const start = Date.parse(attr["day_" + key + "_start"]);
      el["price-" + key + "-time"].textContent = reading !== null && Number.isFinite(start)
        ? card.clock.format(start) : "";
    }
  }
  const times = [];
  if (current !== null && card.periodText(entity)) times.push(card.periodText(entity));
  if (complete && !times.length && /^\d{4}-\d{2}-\d{2}$/.test(attr.market_date || "")) {
    times.push("Prisdygn " + attr.market_date);
  }
  if (!complete) times.push(current === null ? "Prisdata saknas" : "Ofullständigt prisdygn");
  el["price-period"].textContent = times.join(" · ");

  const swedish = swedishZones.map(zone => card.mapPrices[zone]);
  const [first] = swedish;
  const comparable = swedish.every(p => p.value !== null && p.end > p.start &&
    p.start === first.start && p.end === first.end);
  let lowest = "";
  if (comparable) {
    const min = Math.min(...swedish.map(p => p.value));
    const zones = swedishZones.filter(zone => card.mapPrices[zone].value === min);
    lowest = zones.length === swedishZones.length ? "Samma pris i hela Sverige"
      : "Lägst i Sverige nu · " + new Intl.ListFormat("sv-SE").format(zones.map(zone => zone.toUpperCase()));
  }
  el["price-lowest"].textContent = lowest;

  const available = priceZones.filter(zone => card.mapPrices[zone].value !== null);
  const firstPrice = card.mapPrices[available[0]];
  const samePeriod = available.every(zone => card.mapPrices[zone].start === firstPrice.start && card.mapPrices[zone].end === firstPrice.end);
  const when = !available.length ? "Prisdata saknas" : samePeriod ? firstPrice.period : "Flera prisintervall";
  el["map-price-unit"].hidden = !card.showPrices;
  el["map-price-unit"].textContent = ["Spotpris i kr/kWh exkl. moms", when].filter(Boolean).join(" · ");
}
