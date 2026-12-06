export const style = `
* { box-sizing: border-box }
.report {
  --paper: oklch(98% .005 220); --surface: white; --ink: oklch(24% .025 235);
  --muted: oklch(43% .025 235); --line: oklch(85% .016 230); --grid: oklch(88% .013 230);
  --accent: oklch(35% .08 187); --tint: oklch(94% .025 185); --wire: oklch(45% .04 225);
  --branch: oklch(46% .12 57); --focus: oklch(45% .15 250);
  margin: 0; color: var(--ink); background: var(--paper);
  font: 1rem/1.5 system-ui, "Malgun Gothic", sans-serif; overflow-wrap: anywhere;
}
button, select { font: inherit; color: inherit }
button { cursor: pointer }
:focus-visible {
  outline: .18rem solid var(--focus); outline-offset: .12rem;
}
h1, h2, h3, p, figure, ol, ul { margin: 0 }
.mast { display: flex; flex-wrap: wrap; align-items: baseline; gap: .9rem; color: var(--muted);
  background: var(--surface); border-bottom: thin solid var(--line); padding: .9rem clamp(1rem, 4vw, 4rem); font-size: .84rem }
.mast b { color: var(--accent); letter-spacing: -.03em; font-size: 1rem }
main { max-width: 108rem; margin: auto; padding: 1.7rem clamp(1rem, 4vw, 4rem) 2.5rem }
.project { display: flex; align-items: baseline; flex-wrap: wrap; gap: .35rem 1rem; margin-bottom: 1.25rem }
h1 { line-height: 1.15; letter-spacing: -.045em; font-size: clamp(1.7rem, 2.8vw, 2.65rem) }
.project p, .muted, .hint { color: var(--muted); font-size: .87rem }
.picker { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .85rem; margin-bottom: 1rem }
.picker label, h3 { font-size: .9rem; font-weight: 700 }
select, .panel-title button, .jump { color: var(--ink); background: var(--surface); border: thin solid var(--line); border-radius: .4rem }
select { max-width: 100%; padding: .45rem 1rem .45rem .65rem }
.workspace { display: grid; grid-template-columns: minmax(0, 1.85fr) minmax(19rem, 1fr); align-items: start; gap: 1rem }
.diagram-panel, #inspector, .warnings, .empty { min-width: 0; background: var(--surface); border: thin solid var(--line); border-radius: .65rem }
.diagram-panel { overflow: hidden }
.panel-title { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .75rem; padding: .85rem 1.15rem; border-bottom: thin solid var(--line) }
.panel-title h2 { font-size: 1rem }
.panel-title nav { display: flex; align-items: center; flex-wrap: wrap; gap: .8rem }
.panel-title a { font-size: .82rem; color: var(--accent); text-underline-offset: .14em }
.panel-title button, .jump { padding: .35rem .65rem; font-size: .83rem }
.panel-title button:hover, .jump:hover { background: var(--tint); border-color: var(--accent) }
#diagram { background-color: var(--paper); background-image: radial-gradient(var(--grid) .06rem, transparent .075rem);
  background-size: 1rem 1rem; padding: .65rem; height: clamp(21rem, 62vh, 52rem); overflow: auto; overscroll-behavior: contain }
#diagram svg { display: block; margin-inline: auto }
#diagram.fit svg { max-width: 100%; max-height: 100% }
.node { width: calc(100% - .4rem); height: calc(100% - .4rem); margin: .2rem; background: var(--surface);
  border: thin solid var(--wire); border-radius: .55rem; display: flex; flex-direction: column; justify-content: center; align-items: start;
  padding: .3rem .75rem; text-align: left; line-height: 1.15; gap: .25rem }
.node small { color: var(--muted); font-size: .67rem; font-weight: 650 }
.node strong { font-size: .87rem; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden }
.node.branch small { color: var(--branch) }
.node[aria-pressed=true] { background: var(--tint); border: .15rem solid var(--accent) }
.node:focus-visible { outline-offset: -.2rem }
.edge { cursor: pointer }
.wire { fill: none; stroke: var(--wire); stroke-width: 1.8 }
marker path { fill: var(--wire) }
.hit { fill: none; stroke: transparent; stroke-width: 16; pointer-events: stroke }
.optional .wire { stroke-dasharray: 5 4 }
.edge text { font-size: .73rem; font-weight: 650; fill: var(--ink); paint-order: stroke; stroke: var(--paper); stroke-width: 5; stroke-linejoin: round }
.edge:focus { outline: none }
.edge[aria-pressed=true] .wire, .edge:hover .wire, .edge:focus-visible .wire { stroke: var(--accent); stroke-width: 3.5 }
.edge:focus-visible .hit { stroke: var(--focus); stroke-width: 5 }
.hint { padding: .7rem 1.1rem; border-top: thin solid var(--line) }
#inspector { padding: 1.15rem; display: grid; gap: 1.1rem }
.item-type { color: var(--accent); font-size: .8rem; font-weight: 700; margin-bottom: .25rem }
.detail-title h2, .empty h2 { font-size: 1.25rem; line-height: 1.4; letter-spacing: -.025em }
.evidence, .condition, .relations { display: grid; min-width: 0; gap: .4rem }
.condition p { background: var(--tint); padding: .45rem .7rem; border-left: .18rem solid var(--accent) }
.location { color: var(--accent); font-size: .82rem; font-weight: 650 }
code { font-family: ui-monospace, Consolas, "Malgun Gothic", monospace }
.source { font-size: .78rem; line-height: 1.6; padding: .5rem .45rem .5rem 3.7rem; border: thin solid var(--line); border-radius: .4rem; background: var(--paper) }
.source li { padding-left: .35rem; white-space: pre-wrap; tab-size: 2 }
.source li::marker { color: var(--muted) }
.source li.active-line { background: var(--tint); border-left: .17rem solid var(--accent) }
.source li.active-line::marker { color: var(--accent); font-weight: bold }
.jump { text-align: left }
.warnings, .empty { margin-top: 1rem; padding: .85rem 1.1rem }
.warnings summary { cursor: pointer; font-weight: 650; font-size: .9rem }
.warnings ul { margin-top: .5rem }
@media (max-width: 52rem) {
  .workspace { grid-template-columns: minmax(0, 1fr) }
  #diagram { height: clamp(18rem, 44vh, 28rem) }
}
`;
