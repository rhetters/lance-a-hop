export const STYLE = `
:root { color-scheme: dark; --ink: #f2f2f2; --dim: #b4b4b4; --card: #191919; --line: #383838; --bar: #3d8be6; --good: #35b558; --bad: #ff7a7a; }
* { box-sizing: border-box; }
body { margin: 0; background: #0f0f0f; color: var(--ink); font: 16px/1.45 system-ui, sans-serif; }
main { max-width: 1200px; margin: 0 auto; padding: 16px; }
h1 { font-size: 24px; margin: 0; }
h2 { font-size: 18px; margin: 28px 0 10px; }
h3 { font-size: 16px; margin: 0 0 4px; }
h4 { font-size: 14px; margin: 14px 0 0; }
p { margin: 6px 0; overflow-wrap: anywhere; }
a { color: #8fc0ff; display: inline-block; padding: 4px 0; }
small, .sub, th, i { color: var(--dim); font-size: 13px; font-weight: 400; font-style: normal; }
.card, .tile { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px; min-width: 0; }
.tiles, .grid, .notes, .goals { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
.tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.tile { padding: 10px 12px; border-left-width: 4px; }
.tile b, .tile span, .said small { display: block; }
.tile span { font-size: 13px; color: var(--dim); }
.tile.good { border-left-color: var(--good); }
.tile.bad { border-left-color: var(--bad); background: #3a1717; }
.flag.good { color: var(--good); }
.bad, .flag.bad, .fell { color: var(--bad); }
.tile.bad span { color: var(--ink); }
.perfect { color: var(--good); }
.card + .card { margin-top: 12px; }
.grid > .card, .notes > .card { margin-top: 0; }
.big { font-size: 26px; font-weight: 600; }
.row { display: flex; justify-content: space-between; gap: 12px; }
.row span:last-child { text-align: right; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
td, th { padding: 5px 0 5px 8px; text-align: right; border-top: 1px solid var(--line); vertical-align: top; }
td:first-child, th:first-child { text-align: left; padding-left: 0; overflow-wrap: anywhere; }
tr:first-child > * { border-top: 0; }
svg { display: block; width: 100%; height: auto; }
svg text { fill: var(--dim); font-size: 11px; text-anchor: middle; }
svg text.n { fill: var(--ink); font-size: 12px; }
.bar { fill: var(--bar); }
.hit { fill: transparent; }
g:hover .hit { fill: #2a2a2a; }
.base { stroke: var(--line); }
.meter { height: 6px; border-radius: 3px; overflow: hidden; }
.track { fill: var(--line); }
.said p { white-space: pre-wrap; }
.wide .said { border-top: 1px solid var(--line); padding: 8px 0; }
summary { cursor: pointer; padding: 8px 0; color: #8fc0ff; }
button { font: inherit; width: 100%; max-width: 360px; min-height: 48px; margin: 20px 0 8px; border-radius: 10px; border: 1px solid var(--line); background: #2a2a2a; color: var(--ink); cursor: pointer; }
button.bad { background: #a32626; color: #fff; }
footer { margin: 28px 0; }
@media (min-width: 760px) {
  .tiles { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .goals { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px; }
  .grid, .notes { grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); }
  .grid > .wide { grid-column: 1 / -1; }
}
`;
