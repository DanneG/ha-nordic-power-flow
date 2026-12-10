import { BOUNDARIES, GRID, LAKES, LAND, ZONES } from "./nordic-flow-geography.js";
import { priceText } from "./nordic-flow-market.js";

const NS = "http://www.w3.org/2000/svg";
const charts = new WeakMap();
const numbers = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 });
const colors = { domestic: "#75cefa", incoming: "#69e1bc", outgoing: "#f5b577", idle: "#91a4ab", missing: "#697d85" };
let instances = 0;

// Projected positions are schematic hubs within each zone.
const nodes = {
  se1: [372, 109], se2: [279, 210], se3: [262, 372], se4: [231, 504],
  no4: [275, 62], no3: [150, 208], no1: [113, 317], fi: [487, 213],
  dk1: [94, 496], dk2: [166, 532], de_lu: [119, 608], pl: [332, 607], lt: [483, 541],
};
const externalLabels = {
  no4: [-12, 0, "end"], no3: [-12, 0, "end"], no1: [-12, 0, "end"],
  dk1: [-11, 2, "end"], dk2: [-10, 11, "end"], de_lu: [-12, 1, "end"],
  fi: [12, 0, "start"], pl: [11, 2, "start"], lt: [12, 0, "start"],
};
// Prices sit beside their zone labels, clear of the separate MW callouts.
const priceOffsets = {
  se1:[49,-3], se2:[48,0], se3:[49,2], se4:[48,-13],
  no4:[-36,-20], no3:[-34,20], no1:[-33,21], fi:[28,22],
  dk1:[-31,22], dk2:[-69,12], de_lu:[-42,22], pl:[21,22], lt:[25,21],
};

// A pair of Bézier handles, the value-label center, and the static arrow position.
const routes = [
  ["se1", "se2", [354, 146], [311, 163], [342, 177], .48],
  ["se2", "se3", [296, 260], [247, 313], [308, 292], .52],
  ["se3", "se4", [284, 421], [239, 452], [299, 432], .52],
  ["no4", "se1", [320, 61], [345, 84], [350, 60], .51],
  ["no4", "se2", [240, 106], [229, 160], [209, 130], .49],
  ["no3", "se2", [193, 195], [235, 192], [217, 180], .60],
  ["no1", "se3", [164, 322], [210, 347], [183, 314], .54],
  ["fi", "se1", [467, 160], [419, 124], [482, 136], .48],
  ["fi", "se3", [465, 280], [340, 317], [421, 304], .56],
  ["dk1", "se3", [105, 427], [197, 425], [146, 407], .51],
  ["dk2", "se4", [185, 516], [209, 507], [170, 493], .52],
  ["de_lu", "se4", [152, 581], [191, 555], [135, 564], .53],
  ["pl", "se4", [296, 599], [276, 535], [319, 557], .53],
  ["lt", "se4", [392, 553], [338, 493], [380, 499], .50],
];

function element(tag, attributes = {}, parent, content) {
  const item = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
  if (content !== undefined) item.textContent = content;
  if (parent) parent.append(item);
  return item;
}

function arrowPosition(a, b, c, d, t) {
  const u = 1 - t;
  const at = [0, 1].map(i => u ** 3 * a[i] + 3 * u ** 2 * t * b[i] + 3 * u * t ** 2 * c[i] + t ** 3 * d[i]);
  const tangent = [0, 1].map(i => u ** 2 * (b[i] - a[i]) + 2 * u * t * (c[i] - b[i]) + t ** 2 * (d[i] - c[i]));
  return { x: at[0], y: at[1], angle: Math.atan2(tangent[1], tangent[0]) * 180 / Math.PI };
}

const styles = `
  .nfm-root { display:block; width:100%; height:auto; overflow:hidden; background:#0b1922;
    color:#e4edea; isolation:isolate; font-family:system-ui,-apple-system,"Segoe UI",sans-serif; user-select:none; }
  .nfm-root text { pointer-events:none; }
  .nfm-route, .nfm-value { cursor:pointer; }
  .nfm-route { outline:none; }
  .nfm-value text { font-size:15px; font-weight:650; letter-spacing:-.3px; font-variant-numeric:tabular-nums; }
  .nfm-value .nfm-unit { font-size:9.5px; font-weight:550; letter-spacing:.15px; }
  .nfm-stream { animation:nfm-stream 3.8s linear infinite; }
  @keyframes nfm-stream { to { stroke-dashoffset:-44; } }
  .nfm-root[data-motion="off"] .nfm-stream { display:none; }
  @media (prefers-reduced-motion: reduce) { .nfm-root .nfm-stream { display:none; } }
  .nfm-focus { opacity:0 }
  .nfm-route:focus-visible .nfm-focus, .nfm-route[data-selected="yes"] .nfm-focus { opacity:.28; }
  @media (hover:hover) { .nfm-route:hover .nfm-focus { opacity:.22; } }
  .nfm-node-code { font-size:16px; font-weight:690; paint-order:stroke; stroke:#132730; stroke-width:4; stroke-linejoin:round; }
  .nfm-sea { font-family:Georgia,"Times New Roman",serif; font-size:16px; font-style:italic; letter-spacing:1.6px; fill:#748e98; opacity:.72; }
`;

function drawGeography(svg, prefix) {
  const defs = element("defs", {}, svg);
  const ocean = element("linearGradient", { id: prefix + "ocean", x1: 0, x2: 1, y1: 0, y2: 1, gradientUnits: "objectBoundingBox" }, defs);
  element("stop", { offset: 0, "stop-color": "#10242d" }, ocean);
  element("stop", { offset: 1, "stop-color": "#0b1a24" }, ocean);
  const clip = element("clipPath", { id: prefix + "sweden" }, defs);
  element("path", { d: LAND.SWE }, clip);
  const geo = element("g", { "aria-hidden": true, "pointer-events": "none" }, svg);
  element("rect", { width: 600, height: 640, fill: `url(#${prefix}ocean)` }, geo);

  const countryPaths = Object.values(LAND).filter(Boolean).join("");
  element("path", { d: countryPaths, fill: "#192e37", stroke: "#31505b", "stroke-width": 5, opacity: .31, "stroke-linejoin": "round" }, geo);
  for (const d of Object.values(LAND)) {
    if (d) element("path", { d, fill: "#1b3039", stroke: "#3d5660", "stroke-width": .84, "stroke-linejoin": "round" }, geo);
  }
  const sweden = element("g", { "clip-path": `url(#${prefix}sweden)` }, geo);
  element("rect", { width: 600, height: 640, fill: "#35565c" }, sweden);
  const zoneColors = ["#2b4d55", "#25434d", "#2c4c54"];
  ZONES.forEach((d, index) => element("path", { d, fill: zoneColors[index] }, sweden));
  BOUNDARIES.forEach(d => element("path", { d, fill: "none", stroke: "#88a6aa", "stroke-width": 1.05, opacity: .64, "stroke-dasharray": "4 3" }, sweden));
  element("path", { d: LAND.SWE, fill: "none", stroke: "#69888e", "stroke-width": .95, "stroke-linejoin": "round" }, geo);
  element("path", { d: LAKES, fill: "#102630", stroke: "#3c5861", "stroke-width": .55 }, geo);
  element("path", { d: GRID, fill: "none", stroke: "#94aeb5", "stroke-width": .7, opacity: .13, "stroke-dasharray": "2 4" }, geo);
  for (const [lat, y] of [[66, 127], [62, 263], [58, 420], [54, 602]]) {
    element("text", { x: 9, y: y - 5, fill: "#70878e", "font-size": 10, "letter-spacing": 1 }, geo, lat + "°N");
  }
  for (const [text, x, y, angle] of [["Norska havet", 94, 124, -13], ["Bottenhavet", 352, 264, -43], ["Östersjön", 425, 431, -9]]) {
    element("text", { transform: `translate(${x} ${y}) rotate(${angle})`, "text-anchor": "middle", class: "nfm-sea" }, geo, text);
  }
  const compass = element("g", { transform: "translate(36 41)" }, geo);
  element("text", { x: 0, y: -11, fill: "#a7bdc1", "text-anchor": "middle", "font-size": 11, "font-weight": 650 }, compass, "N");
  element("path", { d: "M0,-5 5,10 0,7 -5,10Z", fill: "#9cb6bc" }, compass);
  element("path", { d: "M0,-5 5,10 0,7Z", fill: "#4b6873" }, compass);
}

function zoneName(id) {
  return id === "de_lu" ? "DE-LU" : id.toUpperCase();
}

function drawNodes(svg, onZoneSelect) {
  const layer = element("g", { "pointer-events": "none" }, svg);
  const zoneLabels = [];
  for (const [id, [x, y]] of Object.entries(nodes)) {
    const g = element("g", { transform: `translate(${x} ${y})` }, layer);
    const title = element("title", {}, g);
    let outline;
    if (id.startsWith("se")) {
      outline = element("rect", { x: -25, y: -12, width: 50, height: 24, rx: 7, fill: "#15333a", stroke: "#91b5b4", "stroke-width": 1.3 }, g);
      element("circle", { cx: -16, cy: 0, r: 2.4, fill: "#b1d5ca" }, g);
      element("text", { x: 4, y: .5, "dominant-baseline": "central", "text-anchor": "middle", fill: "#f0f7f1", "font-size": 15, "font-weight": 730 }, g, zoneName(id));
      if (onZoneSelect) {
        g.setAttribute("class", "nfm-zone-select");
        g.setAttribute("role", "button");
        g.setAttribute("tabindex", "0");
        g.setAttribute("pointer-events", "all");
        g.addEventListener("click", () => onZoneSelect(id));
        g.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onZoneSelect(id);
          }
        });
      }
    } else {
      const [dx, dy, align] = externalLabels[id];
      element("circle", { r: 6.1, fill: "#152b35", stroke: "#9bafb4", "stroke-width": 1.2 }, g);
      element("circle", { r: 2.4, fill: "#c5d2d2" }, g);
      element("text", { x: dx, y: dy + .5, "text-anchor": align, "dominant-baseline": "central", class: "nfm-node-code", fill: "#dce6e3" }, g, zoneName(id));
      g.setAttribute("role", "img");
      g.setAttribute("pointer-events", "visiblePainted");
    }
    const [dx, dy] = priceOffsets[id];
    const badge = element("g", { class:"nfm-zone-price", "aria-hidden":true }, g);
    const box = element("rect", { y:-8, height:16, rx:4, fill:"#2b2c3b", stroke:"#675c77", "stroke-width":.6 }, badge);
    const label = element("text", { "text-anchor":"middle", "dominant-baseline":"central", fill:"#ecdcff", "font-size":12.5, "font-weight":650 }, badge);
    zoneLabels.push({id,g,title,badge,box,label,outline,dx,dy});
  }
  return zoneLabels;
}

function drawRoute(route, lines, tags, onSelect, index) {
  const [from, to, p1, p2, [x, y], position] = route;
  const id = from + "_" + to;
  const a = nodes[from], d = nodes[to];
  const geometry = `M${a} C${p1} ${p2} ${d}`;
  const g = element("g", { class: "nfm-route", tabindex: 0, role: "button", fill: "none", "stroke-linecap": "round" }, lines);
  const title = element("title", {}, g);
  element("path", { d: geometry, stroke: "transparent", "stroke-width": 22, "pointer-events": "stroke" }, g);
  const body = element("g", { "pointer-events": "none" }, g);
  const focus = element("path", { class: "nfm-focus", d: geometry, stroke: "currentColor", "stroke-width": 13 }, body);
  const track = element("path", { d: geometry, stroke: "currentColor" }, body);
  const stream = element("path", { d: geometry, class: "nfm-stream", stroke: "#f0fffa", "stroke-dasharray": "2 42", opacity: .9 }, body);
  stream.style.animationDelay = `-${index * .37}s`;
  const arrow = element("path", { d: "M-5,-4.7 5,0 -5,4.7 -2.8,0Z", fill: "currentColor", stroke: "#152830", "stroke-width": 1, "stroke-linejoin": "round" }, body);
  const pos = arrowPosition(a, p1, p2, d, position);
  const tag = element("g", { class: "nfm-value", transform: `translate(${x} ${y})`, "aria-hidden": true }, tags);
  const rect = element("rect", { x: -28, y: -10, width: 56, height: 20, rx: 5, fill: "#11242c", "fill-opacity": .95, stroke: "#3e555b", "stroke-width": .65 }, tag);
  const txt = element("text", { x: 0, y: .7, fill: "#eaf3ef", "text-anchor": "middle", "dominant-baseline": "central" }, tag);
  const number = element("tspan", {}, txt);
  const unit = element("tspan", { class: "nfm-unit", dx: 3, fill: "#b1c2c2" }, txt, "MW");
  const select = () => onSelect?.(id);
  g.addEventListener("click", select);
  tag.addEventListener("click", select);
  g.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select();
    }
  });
  return { id, from, to, g, track, stream, arrow, pos, tag, rect, number, unit, focus, title };
}

export function createFlowMap({ onSelect, onZoneSelect } = {}) {
  const svg = element("svg", { viewBox: "0 0 600 640", xmlns: NS, class: "nfm-root", role: "group", "aria-label": "Karta över Sveriges fysiska elflöden och elområdenas spotpriser" });
  element("style", {}, svg, styles);
  drawGeography(svg, `nfm-${++instances}-`);
  const lines = element("g", {}, svg);
  const tags = element("g", {}, svg);
  const edges = routes.map((route, index) => drawRoute(route, lines, tags, onSelect, index));
  const zoneLabels = drawNodes(svg, onZoneSelect);
  charts.set(svg, {edges, zoneLabels});
  updateFlowMap(svg);
  return svg;
}

export function updateFlowMap(svg, { flows = {}, selected = null, animated = true, showValues = true,
  prices = {}, showPrices = false, priceZone = null } = {}) {
  const chart = charts.get(svg);
  if (!chart) return;
  svg.dataset.motion = animated ? "on" : "off";
  for (const z of chart.zoneLabels) {
    const item = prices[z.id];
    const value = Number.isFinite(item?.value) ? item.value : null;
    const price = priceText(value);
    const description = showPrices ? (value === null ? "Pris saknas" : price + " kr/kWh exkl. moms, " + (item.period || "intervall saknas")) : "";
    const label = [zoneName(z.id), description, z.outline ? "Visa prisstatistik" : ""].filter(Boolean).join(". ");
    z.g.setAttribute("aria-label", label);
    z.title.textContent = label;
    z.badge.style.display = showPrices ? "" : "none";
    z.label.textContent = price;
    const width = Math.max(26, 10 + price.length * 7.3);
    const dx = z.outline ? 29 + width / 2 : z.id === "dk2" ? -50 - width / 2 : z.dx;
    z.badge.setAttribute("transform", `translate(${dx},${z.dy})`);
    z.box.setAttribute("x", -width / 2);
    z.box.setAttribute("width", width);
    if (z.outline) {
      z.g.setAttribute("aria-pressed", String(z.id === priceZone));
      z.outline.setAttribute("stroke", showPrices && z.id === priceZone ? "#d9c4ef" : "#91b5b4");
    }
  }
  for (const e of chart.edges) {
    const value = Number.isFinite(flows[e.id]) ? flows[e.id] : null;
    const active = value !== null && value !== 0;
    const isSelected = selected === e.id;
    const kind = value === null ? "missing" : value === 0 ? "idle" : e.from.startsWith("se") ? "domestic" : value > 0 ? "incoming" : "outgoing";
    const color = colors[kind];
    const width = active ? Math.min(7.5, 1.45 + Math.sqrt(Math.abs(value)) * .068) : 1.4;
    const source = zoneName(value < 0 ? e.to : e.from);
    const target = zoneName(value < 0 ? e.from : e.to);
    const magnitude = value === null ? "–" : active && Math.abs(value) < 1 ? "<1" : numbers.format(Math.abs(value));
    const description = active ? `${source} till ${target}, ${magnitude} MW` : `${source} och ${target}, ${value === null ? "mätvärde saknas" : "0 MW"}`;
    e.g.style.color = color;
    e.g.dataset.selected = isSelected ? "yes" : "no";
    e.g.setAttribute("aria-label", description);
    e.g.setAttribute("aria-pressed", String(isSelected));
    e.title.textContent = description;
    e.track.setAttribute("stroke-width", width);
    e.track.setAttribute("stroke-dasharray", value === null ? "2 6" : "none");
    e.track.setAttribute("opacity", active ? .82 : .64);
    e.focus.setAttribute("stroke-width", width + 7);
    e.arrow.style.display = active ? "" : "none";
    e.arrow.setAttribute("transform", `translate(${e.pos.x},${e.pos.y}) rotate(${e.pos.angle + (value < 0 ? 180 : 0)})`);
    e.stream.style.display = active ? "" : "none";
    e.stream.style.animationDirection = value < 0 ? "reverse" : "normal";
    e.stream.setAttribute("stroke-width", Math.max(1.7, width * .50));
    e.tag.style.display = showValues ? "" : "none";
    e.number.textContent = magnitude;
    e.unit.style.display = value === null ? "none" : "";
    const labelWidth = value === null ? 25 : 28 + magnitude.replace(/\s/g, "").length * 8.6;
    e.rect.setAttribute("x", -labelWidth / 2);
    e.rect.setAttribute("width", labelWidth);
    e.rect.setAttribute("stroke", isSelected ? color : "#3e555b");
    e.rect.setAttribute("stroke-width", isSelected ? 1.7 : .65);
  }
}
