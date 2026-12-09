export const cardStyles = `
:host {
  display:block; min-width:0; container-type:inline-size; color-scheme:dark;
  --ink:#edf5f2; --muted:#a3b5b7; --line:#2a3c42; --sea:#0b1922;
  --internal:#75cefa; --import:#69e1bc; --export:#f5b577;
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
.coverage { display:flex; align-items:center; gap:7px; padding:8px 18px 14px; font-size:11px; color:#a0b1b5; margin-top:auto }
.coverage svg { width:13px; height:13px }
aside { min-width:0; display:flex; flex-direction:column; border-left:1px solid var(--line) }
section { padding:22px; min-width:0 }
aside section + section { border-top:1px solid var(--line) }
h2 { font-size:15px; font-weight:620; letter-spacing:-.015em }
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
  .balance { order:1; padding:14px 18px; border-bottom:1px solid var(--line); display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:10px }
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
  .detail { order:3 }
  .ranking { order:4 }
  .coverage { padding:5px 15px 12px }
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
