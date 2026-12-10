import { createFlowMap, updateFlowMap } from "./nordic-flow-map.js";
import { cardStyles } from "./nordic-flow-style.js";
import { enableMapNavigation } from "./nordic-flow-zoom.js";
import { domesticPanel, marketIds, paintDomestic, paintPrices, priceZones, readPrice, spotPanel } from "./nordic-flow-market.js";

const boundaries = [
  ["se1","se2"], ["se2","se3"], ["se3","se4"],
  ["no4","se1"], ["no4","se2"], ["no3","se2"], ["no1","se3"],
  ["fi","se1"], ["fi","se3"], ["dk1","se3"], ["dk2","se4"],
  ["de_lu","se4"], ["pl","se4"], ["lt","se4"],
].map(([from,to]) => ({from, to, id: from+"_"+to, domestic: from.startsWith("se")}));
const totalId = "sweden_net_import";
const entityIds = [...boundaries.map(border => border.id), totalId, ...marketIds];
const numberFormat = new Intl.NumberFormat("sv-SE", {maximumFractionDigits:0});
const formatMW = value => Math.abs(value) > 0 && Math.abs(value) < 1 ? "<1" : numberFormat.format(Math.abs(value));
const unitFactors = {W: .000001, kW: .001, MW: 1, GW: 1000};
const area = code => code.toUpperCase().replace("_","-");
const brandIcon = new URL("./nordic-flow-icon.svg", import.meta.url).href;
const paths = {
  balance:'<path d="M3 7h15m-4-4 4 4-4 4M21 17H6m4-4-4 4 4 4"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  play:'<path d="m7 4 12 8-12 8Z" fill="currentColor" stroke="none"/>',
  fit:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  links:'<circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="m8 11 8-5m-8 7 8 5"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';

function exampleStates() {
  const values = [1540,6420,2780,420,120,-80,-460,-1280,-760,-590,-1040,-180,-240,610];
  const period = {interval_start:"2026-02-05T12:00:00Z",interval_end:"2026-02-05T12:15:00Z",unit_of_measurement:"MW"};
  const result = {};
  let imports = 0, exports = 0;
  boundaries.forEach(({id,domestic},i) => {
    const value = values[i];
    result["sensor.nordic_power_flow_"+id] = {state:String(value),attributes:period};
    if (!domestic) {
      imports += Math.max(value,0);
      exports += Math.max(-value,0);
    }
  });
  result["sensor.nordic_power_flow_"+totalId] = {
    state:String(imports-exports), attributes:{...period,gross_import_mw:imports,gross_export_mw:exports},
  };
  const rates = [.21,.27,.87,1.04,.16,.29,.85,.66,.91,1.04,1.09,.89,.98];
  priceZones.forEach((zone, i) => {
    const price = rates[i];
    result["sensor.nordic_power_flow_price_" + zone] = {state:String(price), attributes:{
      unit_of_measurement:"SEK/kWh", interval_start:"2026-02-05T12:15:00Z", interval_end:"2026-02-05T12:30:00Z",
      market_date:"2026-02-05", day_complete:true, day_min:price-.25, day_max:price+.42,
      day_mean:price+.08, day_min_start:"2026-02-05T03:30:00Z", day_max_start:"2026-02-05T16:45:00Z",
    }};
  });
  for (const [key, value] of Object.entries({generation:24860,consumption:21130,power_balance:3730})) {
    result["sensor.nordic_power_flow_sweden_" + key] = {state:String(value),attributes:{
      ...period,interval_start:"2026-02-05T11:45:00Z",interval_end:"2026-02-05T12:00:00Z",
      ...(key === "power_balance" ? {deficit_minutes_24h:315,covered_minutes_24h:1425} : {}),
    }};
  }
  return result;
}
const demoStates = exampleStates();

function readEntity(entity) {
  const raw = entity?.state;
  const factor = unitFactors[entity?.attributes?.unit_of_measurement];
  if (typeof raw !== "string" || !raw.trim() || !Number.isFinite(factor)) return null;
  const value = Number(raw) * factor;
  return Number.isFinite(value) ? value : null;
}

function routeInfo(border, value) {
  const direction = value === null || value === 0 ? "↔" : "→";
  const [from,to] = value < 0 ? [border.to,border.from] : [border.from,border.to];
  const kind = value === null || value === 0 ? "muted" : border.domestic ? "internal" : value > 0 ? "import" : "export";
  return {from:area(from),to:area(to),direction,color:"var(--"+kind+")"};
}

const skeleton = `<style>`+cardStyles+`</style><ha-card>
  <header>
    <div class="heading"><img class="brand-icon" src="${brandIcon}" alt=""><div><h1>Effektkarta</h1><p class="sub">Elflöden och spotpriser i Norden</p></div></div>
    <span class="status"><i></i><span id="status"></span></span>
  </header>
  <main>
    <div class="carto">
      <div class="toolbar">
        <div class="legend"><span><i class="internal"></i>Inom Sverige</span><span><i class="imp"></i>Import</span><span><i class="exp"></i>Export</span></div>
        <div class="tools"><button id="values" type="button" aria-label="Visa MW på kartan">MW</button><button id="prices" type="button" aria-label="Visa spotpriser på kartan">Priser</button><button id="motion" type="button" aria-label="Animera elflöden"></button></div>
      </div>
      <div class="map" id="map">
        <div class="map-controls" role="group" aria-label="Kartzoom">
          <button type="button" id="zoom-in" aria-label="Zooma in" title="Zooma in (+)">+</button>
          <button type="button" id="zoom-out" aria-label="Zooma ut" title="Zooma ut (−)">−</button>
          <button type="button" id="zoom-reset" aria-label="Visa hela kartan" title="Visa hela kartan (0)">`+icon("fit")+`</button>
        </div>
        <span class="map-help" id="map-help">Nyp med två fingrar eller håll Ctrl eller ⌘ och rulla för att zooma. Dra för att panorera när kartan är inzoomad. Använd + och −, piltangenterna och 0 med tangentbordet.</span>
      </div>
      <div class="map-foot"><div class="coverage">`+icon("links")+`<span id="coverage"></span></div><div class="map-price-unit" id="map-price-unit"></div></div>
      ${spotPanel}
    </div>
    <aside>
      ${domesticPanel}
      <section class="balance" id="balance">
        <h2 class="balance-top">`+icon("balance")+` Sveriges elutbyte</h2><p class="exchange-source">Fysiska gränsflöden · ENTSO-E</p>
        <p class="direction" id="direction"></p>
        <div class="reading"><strong id="net"></strong><span>MW</span></div>
        <p class="period" id="total-period"></p>
        <p class="footnote" id="setup" hidden>Aktivera Nordic Power Flow i YAML eller under <a href="/config/integrations">Enheter och tjänster</a>.</p>
        <div class="gross-block" id="gross-block" hidden>
          <div class="bar" aria-hidden="true"><i id="import-bar"></i><i id="export-bar"></i></div>
          <div class="gross"><div><p><i class="imp"></i>Import</p><strong id="import-mw"></strong></div><div><p><i class="exp"></i>Export</p><strong id="export-mw"></strong></div></div>
        </div>
      </section>
      <section class="ranking"><h2>Störst flöden</h2><div class="ranks" id="ranks"></div><p class="footnote" id="empty-ranking" hidden>Väntar på mätvärden.</p></section>
      <section class="detail">
        <h2><label for="select">Förbindelse</label></h2>
        <select id="select"><option value="">Välj en förbindelse</option></select>
        <div id="route-detail" hidden aria-live="polite">
          <div class="detail-route" id="detail-route"></div>
          <p class="detail-power" id="detail-power"></p>
          <p class="period" id="detail-period"></p>
        </div>
      </section>
    </aside>
  </main>
</ha-card>`;

class NordicFlowCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"}).innerHTML = skeleton;
    this.el = Object.fromEntries([...this.shadowRoot.querySelectorAll("[id]")].map(node=>[node.id,node]));
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.timeZone = "Europe/Stockholm";
    this.setFormatters();
    this.selected = "";
    this.priceZone = "se3";
    this.showPrices = true;
    this.showValues = true;
    this.motion = !this.reducedMotion.matches;
    this.preferenceChanged = () => {
      this.motion = this.config?.animated !== false && !this.reducedMotion.matches;
      this.paint();
    };
    this.map = createFlowMap({onSelect:id=>this.select(id), onZoneSelect:zone=>this.selectPriceZone(zone)});
    this.map.setAttribute("tabindex", "0");
    this.map.setAttribute("aria-describedby", "map-help");
    this.el.map.append(this.map);
    this.clearMapGesture = enableMapNavigation(this.map, {
      in: this.el["zoom-in"], out: this.el["zoom-out"], reset: this.el["zoom-reset"],
    });
    for (const {id,from,to} of boundaries) {
      this.el.select.add(new Option(area(from)+" ↔ "+area(to),id));
    }
    this.el.select.addEventListener("change",()=>this.select(this.el.select.value));
    this.el.motion.addEventListener("click",()=>{this.motion = !this.motion; this.paint();});
    this.el.values.addEventListener("click",()=>{this.showValues = !this.showValues; this.paint();});
    this.el.prices.addEventListener("click",()=>{this.showPrices = !this.showPrices; this.paint();});
    this.el["price-zones"].addEventListener("click", event => {
      const zone = event.target.closest("button")?.dataset.zone;
      if (zone) this.selectPriceZone(zone);
    });
    this.el["power-history"].addEventListener("click", () => {
      if (this.el["power-history"].disabled) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles:true, composed:true, detail:{entityId:this.entityId("sweden_power_balance")},
      }));
    });
    this.ranks = Array.from({length:3},()=>{
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = '<div class="rank-line"><span class="rank-name"></span><span class="rank-value"></span></div><div class="track"><i></i></div>';
      button.addEventListener("click",()=>this.select(button.dataset.id));
      this.el.ranks.append(button);
      return button;
    });
  }

  connectedCallback() { this.reducedMotion.addEventListener("change",this.preferenceChanged); }
  disconnectedCallback() {
    this.reducedMotion.removeEventListener("change",this.preferenceChanged);
    this.clearMapGesture();
  }
  static getStubConfig() { return {type:"custom:nordic-flow-card"}; }
  getCardSize() { return 12; }
  getGridOptions() { return {columns:"full", rows:"auto", min_columns:6}; }

  setConfig(config) {
    this.config = config;
    this.motion = config.animated !== false && !this.reducedMotion.matches;
    this.showValues = config.show_values !== false;
    this.showPrices = config.show_prices !== false;
    this.el.status.textContent = config.demo === true ? "Exempeldata" : "Mätdata";
    this.lastEntities = null;
    this.refresh();
  }
  set hass(hass) {
    this.ha = hass;
    this.refresh();
  }
  setFormatters() {
    this.clock = new Intl.DateTimeFormat("sv-SE",{timeZone:this.timeZone,hour:"2-digit",minute:"2-digit"});
    this.day = new Intl.DateTimeFormat("sv-SE",{timeZone:this.timeZone,day:"numeric",month:"short"});
  }
  periodText(entity) {
    const start = Date.parse(entity?.attributes?.interval_start);
    const end = Date.parse(entity?.attributes?.interval_end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return "";
    const sameDay = this.day.format(start) === this.day.format(end);
    return this.day.format(start)+" · "+this.clock.format(start)+"–"+(sameDay?"":this.day.format(end)+" ")+this.clock.format(end);
  }
  entityId(key) {
    return (this.config.demo !== true && this.config.entities?.[key]) || "sensor.nordic_power_flow_" + key;
  }
  refresh() {
    if (!this.config) return;
    const demo = this.config.demo === true;
    const states = demo ? demoStates : (this.ha?.states || {});
    const zone = demo ? "Europe/Stockholm" : (this.ha?.config?.time_zone || "Europe/Stockholm");
    const zoneChanged = zone !== this.timeZone;
    if (zoneChanged) {this.timeZone = zone; this.setFormatters();}
    const entities = entityIds.map(id => states[this.entityId(id)]);
    if (!zoneChanged && this.lastEntities && entities.every((item,i)=>item === this.lastEntities[i])) return;
    this.lastEntities = entities;
    this.byId = Object.fromEntries(entityIds.map((id,i)=>[id,entities[i]]));
    this.flows = Object.fromEntries(boundaries.map(({id})=>[id,readEntity(this.byId[id])]));
    this.balanceEntity = this.byId[totalId];
    this.mapPrices = Object.fromEntries(priceZones.map(zone => {
      const entity = this.byId["price_" + zone];
      return [zone, { value:readPrice(entity), period:this.periodText(entity),
        start:Date.parse(entity?.attributes?.interval_start),end:Date.parse(entity?.attributes?.interval_end) }];
    }));
    this.paint();
  }
  select(id) {
    this.selected = id;
    this.el.select.value = id;
    this.paint();
  }
  selectPriceZone(zone) {
    this.priceZone = zone;
    this.paint();
  }
  paint() {
    if (!this.flows) return;
    const el = this.el;
    updateFlowMap(this.map,{flows:this.flows,selected:this.selected,animated:this.motion,showValues:this.showValues,
      prices:this.mapPrices,showPrices:this.showPrices,priceZone:this.priceZone});
    paintDomestic(this, readEntity, formatMW);
    paintPrices(this);
    el.prices.setAttribute("aria-pressed", String(this.showPrices));
    el.prices.title = this.showPrices ? "Dölj spotpriser på kartan" : "Visa spotpriser på kartan";
    el.motion.innerHTML = icon(this.motion?"pause":"play");
    el.motion.setAttribute("aria-pressed",String(this.motion));
    el.motion.disabled = this.reducedMotion.matches;
    el.motion.title = this.reducedMotion.matches ? "Minskad rörelse är aktiverat på din enhet" :
      this.motion ? "Pausa animationen" : "Spela upp animationen";
    el.values.setAttribute("aria-pressed",String(this.showValues));
    el.values.title = this.showValues?"Dölj MW på kartan":"Visa MW på kartan";
    const measured = boundaries.filter(({id})=>this.flows[id] !== null);
    el.coverage.textContent = measured.length+" av "+boundaries.length+" förbindelser med mätvärde";
    const net = readEntity(this.balanceEntity);
    el.balance.style.setProperty("--tone",net === null || net === 0 ? "var(--muted)" : net > 0 ? "var(--import)" : "var(--export)");
    el.direction.textContent = net === null ? "Netto saknas" : net === 0 ? "I balans" : net > 0 ? "Nettoimport" : "Nettoexport";
    el.net.textContent = net === null ? "—" : formatMW(net);
    let period = this.periodText(this.balanceEntity);
    if (net === null) {
      const missing = boundaries.filter(({id,domestic})=>!domestic && this.flows[id] === null);
      if (!measured.length) {
        period = "Väntar på de första mätvärdena.";
      } else if (missing.length) {
        const names = missing.map(({from,to})=>area(from)+"–"+area(to));
        period = "Mätvärden saknas för "+new Intl.ListFormat("sv-SE").format(names)+".";
      } else {
        period = "Väntar på ett gemensamt mätintervall för utlandsförbindelserna.";
      }
    }
    el["total-period"].textContent = period;
    el.setup.hidden = !this.ha || this.lastEntities.some(Boolean);
    const grossImport = this.balanceEntity?.attributes?.gross_import_mw;
    const grossExport = this.balanceEntity?.attributes?.gross_export_mw;
    const hasGross = net !== null && Number.isFinite(grossImport) && Number.isFinite(grossExport);
    el["gross-block"].hidden = !hasGross;
    if (hasGross) {
      el["import-bar"].style.width = (grossImport/(grossImport+grossExport || 1)*100)+"%";
      el["export-bar"].style.width = (grossExport/(grossImport+grossExport || 1)*100)+"%";
      el["import-mw"].textContent = formatMW(grossImport)+" MW";
      el["export-mw"].textContent = formatMW(grossExport)+" MW";
    }
    const ordering = measured.sort((a,b)=>Math.abs(this.flows[b.id])-Math.abs(this.flows[a.id]));
    el["empty-ranking"].hidden = ordering.length > 0;
    this.ranks.forEach((button,i)=>{
      const border = ordering[i];
      button.hidden = !border;
      if (!border) return;
      const value = this.flows[border.id];
      const route = routeInfo(border,value);
      button.style.setProperty("--tone",route.color);
      button.dataset.id = border.id;
      button.setAttribute("aria-pressed",String(border.id === this.selected));
      button.querySelector(".rank-name").textContent = route.from+" "+route.direction+" "+route.to;
      button.querySelector(".rank-value").textContent = formatMW(value)+" MW";
      button.querySelector(".track i").style.width = (100*Math.abs(value)/(Math.abs(this.flows[ordering[0].id])||1))+"%";
    });
    const border = boundaries.find(item=>item.id === this.selected);
    el["route-detail"].hidden = !border;
    if (border) {
      const value = this.flows[border.id], route = routeInfo(border,value);
      el["route-detail"].style.setProperty("--tone",route.color);
      el["detail-route"].textContent = route.from+" "+route.direction+" "+route.to;
      el["detail-power"].textContent = value === null ? "Mätvärde saknas" : formatMW(value)+" MW";
      el["detail-period"].textContent = value === null ? "" : this.periodText(this.byId[border.id]);
    }
  }
}

if (!customElements.get("nordic-flow-card")) {
  customElements.define("nordic-flow-card",NordicFlowCard);
  window.customCards = window.customCards || [];
  window.customCards.push({type:"nordic-flow-card",name:"Effektkarta",description:"Animerade elflöden mellan Sveriges elområden och grannländer."});
}
