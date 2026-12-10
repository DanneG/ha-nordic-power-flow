export const cardStyles = `
:host {
  display:block; min-width:0; container-type:inline-size; color-scheme:dark;
  --ink:#edf5f2; --muted:#a3b5b7; --line:#2a3c42; --sea:#0b1922;
  --internal:#75cefa; --import:#69e1bc; --export:#f5b577;
  --price:#e2cdef;
  font-family:Inter,"Segoe UI",Roboto,Arial,sans-serif; font-variant-numeric:tabular-nums;
}
* { box-sizing:border-box }
[hidden] { display:none !important }
ha-card { display:block; overflow:hidden; background:#101f27; color:var(--ink); border:1px solid #344950; border-radius:20px; box-shadow:0 12px 40px #060e131f }
header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:22px 24px; border-bottom:1px solid var(--line); background:linear-gradient(112deg,#183239,#15282f 70%) }
h1,h2,h3,p { margin:0 }
header .heading { display:flex; align-items:center; gap:14px; min-width:0 }
.brand-icon { display:block; flex:none; width:46px; height:46px; object-fit:contain }
h1 { font-size:clamp(23px,3.8cqi,31px); font-weight:650; letter-spacing:-.05em; line-height:1.12 }
.sub { margin-top:5px; font-size:13px; color:#b5c9c7 }
.status { flex:none; display:inline-flex; align-items:center; gap:7px; color:#c2d2d1; font-size:11px; font-weight:600; padding:7px 10px; border:1px solid #385057; border-radius:20px; letter-spacing:.015em }
.status i,.legend i,.gross i { width:7px; height:7px; display:inline-block; border-radius:50%; background:var(--muted); flex:none }
.status i { background:#7ab7b2 }
main { display:grid; grid-template-columns:minmax(0,1.8fr) minmax(252px,.95fr) }
.carto { min-width:0; background:var(--sea); display:flex; flex-direction:column; }
.toolbar { padding:13px 15px 6px; display:flex; align-items:center; justify-content:space-between; gap:5px; flex-wrap:wrap }
.legend,.tools,.gross,.rank-name,.detail-route { display:flex; align-items:center }
.legend { gap:13px; font-size:11px; color:#c4d2d3 }
.legend span { display:inline-flex; align-items:center; gap:5px }
.legend .internal { background:var(--internal) }
.legend .imp,.gross .imp { background:var(--import) }
.legend .exp,.gross .exp { background:var(--export) }
.tools { gap:4px }
button,select { color:inherit; font:inherit }
button { cursor:pointer }
.tools button { background:transparent; border:1px solid #344b53; border-radius:7px; height:30px; min-width:33px; display:grid; place-items:center; padding:0 6px; color:#d5e0df; font-size:11px; font-weight:650 }
.tools button:hover,.tools button:focus-visible { background:#243b44 }
.tools button[aria-pressed=false] { color:#95a7aa }
.tools #prices[aria-pressed=true] { border-color:#76637c; color:var(--price); background:#302d3b }
.tools button:disabled { opacity:.55; cursor:default }
.tools svg { width:14px; height:14px }
button:focus-visible,select:focus-visible { outline:2px solid #8ce2d0; outline-offset:2px }
.map { position:relative; width:100%; min-width:0; margin:auto 0 }
.map>svg { display:block; width:100%; height:auto; max-width:100%; touch-action:pan-y }
.map>svg[data-zoomed=true] { touch-action:none; cursor:grab }
.map>svg[data-dragging=true],.map>svg[data-dragging=true] .nfm-route,.map>svg[data-dragging=true] .nfm-value { cursor:grabbing }
.map>svg:focus-visible { outline:2px solid #8ce2d0; outline-offset:-2px }
.map-controls { position:absolute; z-index:1; top:8px; right:10px; display:flex; background:#142a32f2; border:1px solid #3d555d; border-radius:8px }
.map-controls button { display:grid; place-items:center; width:32px; height:32px; padding:0; border:0; border-radius:7px; color:#e0eae8; background:transparent; font-size:20px; line-height:1 }
.map-controls button[aria-disabled=true] { color:#81969c; cursor:default }
.map-controls button:hover:not([aria-disabled=true]) { background:#29434c }
.map-controls svg { width:17px; height:17px }
.map-help { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap }
@media (pointer:coarse) {
  .map-controls button { width:44px; height:44px }
  @container (max-width:480px) {
    .map-controls { top:38%; right:5px; flex-direction:column }
  }
}
.map-foot { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:5px 15px; padding:9px 16px 13px }
.coverage { display:flex; align-items:center; gap:7px; font-size:11px; color:#a0b1b5 }
.coverage svg { width:13px; height:13px }
.map-price-unit { color:var(--price); font-size:10px; line-height:1.45 }
.nfm-zone-select { cursor:pointer; outline:none }
.nfm-zone-select:focus-visible>rect { stroke:#fff; stroke-width:2.5 }
aside { min-width:0; display:flex; flex-direction:column; border-left:1px solid var(--line) }
section { padding:22px; min-width:0 }
aside section + section { border-top:1px solid var(--line) }
h2 { font-size:15px; font-weight:620; letter-spacing:-.015em }
.domestic { background:linear-gradient(125deg,#20363c,#14262f 80%); padding:22px }
.source-note,.exchange-source,.spot-unit { margin-top:4px; font-size:11px; line-height:1.4; color:var(--muted) }
.source-note a { color:inherit }
.power-reading { display:block; width:100%; padding:0; border:0; background:none; text-align:left; color:var(--ink); margin:17px 0 4px }
.power-reading:disabled { cursor:default; opacity:1 }
.power-kind { display:block; color:#bcd5dd; font-size:13px; font-weight:550 }
.power-amount { display:flex; align-items:baseline; gap:6px; color:#bed0d0; font-size:16px }
.power-amount strong { font-family:"Segoe UI Variable Display","Segoe UI",Roboto,Arial,sans-serif; font-size:clamp(34px,5.5cqi,49px); color:var(--ink); line-height:1.07; letter-spacing:-.06em; font-weight:560 }
.history-link { margin-left:auto; color:#afc6c7; font-size:15px }
.power-reading:disabled .history-link { display:none }
.domestic-meters { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:15px 0 11px }
.domestic-meters p,.deficit-history p,.spot-stats p { color:var(--muted); font-size:11px }
.domestic-meters strong,.deficit-history strong { display:block; margin-top:3px; font-size:15px; font-weight:600 }
.domestic-meters small,.deficit-history small,.spot-stats small { display:block; color:var(--muted); font-size:10px; line-height:1.4 }
.deficit-history { border-top:1px solid var(--line); padding-top:10px }
.deficit-history>div { display:flex; align-items:baseline; justify-content:space-between; gap:6px }
.deficit-history strong { margin:0; font-size:14px }
.deficit-history small { margin-top:3px }
.spot-panel { padding:17px 18px 16px; border-top:1px solid #38404d; background:linear-gradient(130deg,#232c37,#192831) }
.spot-head { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap }
.price-zones { display:flex; overflow:hidden; padding:2px; border:1px solid #49515d; border-radius:8px }
.price-zones button { border:0; color:#c2cacc; background:transparent; padding:5px 8px; border-radius:5px; font-size:12px; font-weight:600 }
.price-zones button[aria-pressed=true] { color:#211d28; background:var(--price) }
.price-zones button:focus-visible { outline-offset:-2px; outline-color:#b993d3 }
.spot-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); margin:14px 0 8px }
.spot-stats>div { padding-left:11px; border-left:1px solid #3c4650; min-width:0 }
.spot-stats>div:first-child { padding-left:0; border-left:0 }
.spot-stats strong { display:block; color:var(--ink); font-size:clamp(17px,2.4cqi,22px); font-weight:600; margin-top:2px; letter-spacing:-.035em }
.spot-now strong { color:var(--price) }
.price-time.period { font-size:11px }
.spot-foot { display:flex; flex-wrap:wrap; gap:4px 12px; align-items:baseline; justify-content:space-between }
.spot-foot #price-lowest { font-size:11px; color:var(--price) }
.balance { padding-top:25px; padding-bottom:25px; background:linear-gradient(157deg,#1a3033,#13252b 72%) }
.balance-top { display:flex; gap:7px; align-items:center; color:#c8d8d5; font-size:13px; font-weight:550 }
.balance-top svg { width:16px; height:16px;color:#a6c1bc }
.direction { font-size:16px; font-weight:550; margin-top:19px; color:var(--tone,var(--muted)) }
.reading { display:flex; align-items:baseline; gap:8px; line-height:1.06; margin:4px 0 9px }
.reading strong { font-family:"Segoe UI Variable Display","Segoe UI",Roboto,Arial,sans-serif; font-size:clamp(40px,6.6cqi,62px); font-weight:550; letter-spacing:-.065em; white-space:nowrap; }
.reading span { color:#b9c9c7; font-size:19px; font-weight:500; letter-spacing:-.025em }
.period { color:var(--muted); font-size:12px; line-height:1.45 }
.bar { display:flex; gap:3px; height:5px; margin:23px 0 10px; border-radius:6px; overflow:hidden; background:#304047 }
.bar i { display:block; min-width:0; height:100% }
.bar i:first-child { background:var(--import) }
.bar i:last-child { background:var(--export) }
.gross { align-items:flex-start; justify-content:space-between; gap:12px }
.gross p { color:var(--muted); font-size:11px; display:flex; align-items:center; gap:5px }
.gross strong { display:block; margin-top:3px; font-weight:550; font-size:13px }
.ranks { display:grid; gap:2px; margin-top:13px }
.ranks button { display:block; width:100%; padding:8px 0; border:0; border-radius:4px; background:none; text-align:left }
.ranks button:hover .rank-name { color:white }
.rank-line { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:3px 8px; font-size:13px; font-weight:550 }
.rank-name { gap:6px; color:#d8e6e3 }
.rank-name span,.detail-route span { color:var(--tone) }
.rank-value { white-space:nowrap }
.track { margin-top:7px; height:3px; border-radius:5px; background:#26383e }
.track i { display:block; height:100%; border-radius:inherit; background:var(--tone); opacity:.95 }
select { width:100%; max-width:100%; background:#1b3038; color:#deebe8; border:1px solid #395058; border-radius:8px; min-height:38px; padding:6px 9px; font-size:13px; margin:13px 0 0 }
.detail-route { flex-wrap:wrap; gap:7px; margin:13px 0 4px; font-size:15px; font-weight:600 }
.detail-power { color:var(--tone); font-weight:600; font-size:14px; margin-bottom:4px }
.footnote { margin-top:7px; font-size:12px; line-height:1.45; color:var(--muted) }
a { color:var(--import); text-underline-offset:3px }
@container (max-width:719px) {
  main { display:flex; flex-direction:column }
  aside { display:contents }
  header { padding:15px 16px }
  section { padding:16px 18px }
  .domestic { order:1; padding:15px 18px; border-bottom:1px solid var(--line) }
  .power-reading { margin-top:10px }
  .domestic-meters { margin:10px 0 }
  .balance { order:3; padding:14px 18px; border-bottom:1px solid var(--line); display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:10px }
  .exchange-source { grid-column:1 / -1; grid-row:3; font-size:10px }
  .balance-top { grid-column:1; grid-row:1; font-size:12px }
  .direction { margin-top:2px; grid-column:1; grid-row:2; font-size:15px }
  .reading { grid-column:2; grid-row:1 / 3; margin:0; gap:5px }
  .reading strong { font-size:clamp(28px,7cqi,42px) }
  .reading span { font-size:15px }
  .balance>.period,.balance>.footnote,.gross-block { grid-column:1 / -1 }
  .balance>.period { margin-top:4px; font-size:11px }
  .gross-block .bar { margin:12px 0 7px }
  .gross>div { display:flex; align-items:baseline; gap:5px }
  .gross strong { margin:0 }
  .carto { order:2 }
  .detail { order:4 }
  .ranking { order:5 }
  .map-foot { padding:6px 15px 12px }
  .toolbar { padding:10px 12px 3px }
  .legend { gap:10px }
  .ranks button { padding:9px 0 }
}
@container (max-width:379px) {
  .brand-icon { width:35px; height:36px }
  header .heading { gap:9px }
  header { padding:13px 12px; gap:4px }
  .sub { font-size:11px }
  .status { padding:5px 6px; font-size:10px; gap:4px }
  .legend { gap:7px; font-size:10px }
}
`;
