// Embedded in the downloaded HTML so the report also works directly from the filesystem.
export const presentationWebCss = `
:root {
  color-scheme: light;
  --ink: hsl(214 42% 17%); --muted: hsl(212 17% 35%); --accent: hsl(202 77% 30%);
  --navy: hsl(212 58% 20%); --ice: hsl(195 75% 83%); --line: hsl(213 24% 83%);
  --wash: hsl(211 32% 96%); --paper: white; --edge: clamp(1.25rem, 3vw, 3.25rem);
  font-family: "Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", system-ui, sans-serif;
  line-height: 1.65; color: var(--ink); background: var(--wash);
}
* { box-sizing: border-box; }
body {
  margin: 0 auto; max-width: 102rem; padding: var(--edge);
  display: grid; grid-template-columns: clamp(13rem, 20vw, 19rem) minmax(0, 1fr);
  gap: var(--edge); align-items: start; word-break: keep-all; overflow-wrap: anywhere;
}
a { color: var(--accent); text-underline-offset: .2em; }
:focus-visible { outline: .18rem solid currentColor; outline-offset: .18rem; }
.skip { position: fixed; left: 1rem; top: 1rem; z-index: 2; padding: .6rem 1rem; background: var(--paper); transform: translateY(-250%); }
.skip:focus { transform: none; }
#contents { position: sticky; top: var(--edge); max-height: calc(100vh - 2 * var(--edge)); overflow: auto; padding: .25rem .8rem .6rem .25rem; }
.toc-title { margin: 0; padding-bottom: .7rem; border-bottom: .14rem solid var(--navy); font-weight: 750; font-size: 1.1rem; }
#contents ol { list-style: decimal-leading-zero; padding-inline-start: 2.1rem; margin: .45rem 0 0; }
#contents li { padding: .25rem 0 .25rem .15rem; color: var(--muted); }
#contents li::marker { font-variant-numeric: tabular-nums; font-size: .76rem; }
#contents a { display: block; padding: .16rem .2rem; line-height: 1.5; font-size: .87rem; color: var(--ink); text-decoration: none; }
#contents a:hover, #contents a:focus-visible { text-decoration: underline; color: var(--accent); }
main { min-width: 0; }
.cover, .slide { padding: var(--edge); scroll-margin-block-start: 1rem; }
.cover { background: var(--navy); color: var(--paper); padding-block: clamp(2rem, 5vw, 5rem) var(--edge); }
.cover-type, .folio, .extent, .source { font-variant-numeric: tabular-nums; }
.cover-type { margin: 0 0 1.7rem; color: var(--ice); font-weight: 700; }
h1, h2 { margin: 0; line-height: 1.27; letter-spacing: -.045em; text-wrap: balance; }
h1 { max-width: 18em; font-size: clamp(2.25rem, 4vw, 4.5rem); }
h2 { font-size: clamp(1.6rem, 2.5vw, 2.65rem); }
.extent { margin: 2rem 0 .65rem; color: var(--ice); font-size: .9rem; }
.start { display: inline-block; color: var(--paper); font-size: .95rem; font-weight: 700; }
.start b { margin-left: .45em; }
.cover .message { color: var(--paper); }
.slide { background: var(--paper); margin-block-start: var(--edge); border-top: .2rem solid var(--navy); }
.folio { font-size: .88rem; font-weight: 700; color: var(--accent); margin: 0 0 .75rem; }
.message { font-size: clamp(1.05rem, 1.28vw, 1.26rem); line-height: 1.65; margin: .9rem 0 0; color: var(--muted); white-space: pre-line; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); padding: 0; margin: 1.9rem 0; list-style: none; border-block: .08rem solid var(--line); }
.kpis li { min-width: 0; padding: 1rem .8rem 1rem 0; }
.kpis p { margin: 0; }
.metric-label { color: var(--accent); font-size: .86rem; font-weight: 700; }
.kpis strong { display: block; font-variant-numeric: tabular-nums; font-size: clamp(1.35rem, 2vw, 2rem); line-height: 1.35; margin: .22rem 0; }
.metric-detail { color: var(--muted); font-size: .84rem; }
.chart-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 23rem), 1fr)); gap: 1.2rem; margin-block: 1.6rem; }
.table-scroll { overflow-x: auto; margin: 1.8rem 0; }
.source-table { width: 100%; border-collapse: collapse; font-size: .91rem; line-height: 1.5; font-variant-numeric: tabular-nums; }
.source-table caption { text-align: left; font-size: 1rem; font-weight: 700; padding-bottom: .55rem; }
.source-table th, .source-table td { text-align: start; vertical-align: top; min-width: 5.5rem; padding: .55rem .65rem; border-bottom: .07rem solid var(--line); white-space: pre-line; }
.source-table th { color: var(--navy); background: var(--wash); border-top: .12rem solid var(--navy); }
.analysis { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: .7rem 1rem; margin: 1.8rem 0; }
.analysis dt, .slide footer b { color: var(--accent); font-size: .9rem; font-weight: 700; }
.analysis dd { margin: 0; white-space: pre-line; }
.slide footer { padding-top: .75rem; border-top: .07rem solid var(--line); }
.source { color: var(--muted); font-size: .85rem; margin: .25rem 0 0; white-space: pre-line; }
.back { display: inline-block; margin-top: .9rem; font-size: .82rem; }
@media (max-width: 56rem) {
  body { display: block; }
  #contents { position: static; max-height: 12rem; padding: .45rem; margin-block-end: 1rem; }
  .analysis { grid-template-columns: 1fr; gap: .1rem; }
  .analysis dd + dt { margin-top: .65rem; }
}
@media print {
  body { display: block; padding: 0; background: white; font-size: 10pt; }
  #contents, .skip, .start, .back { display: none; }
  .cover, .slide { background: white; color: black; margin: 0; padding: .5rem 0; }
  .cover .message, .cover-type, .extent { color: black; }
  .slide { break-before: page; }
  h1, h2, caption, thead { break-after: avoid; }
  tr, figure.web-chart { break-inside: avoid; }
  .table-scroll { overflow: visible; }
  .source-table :is(td, th) { min-width: 0; padding: .25rem; }
}`;
