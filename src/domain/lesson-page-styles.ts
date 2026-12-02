// Included inline so the hosted lesson and the copy in its ZIP share the same skin.
export const lessonPageStyles = `
  html {
    color-scheme: light dark;
    --lesson-ink: light-dark(#172822, #edf6f0);
    --lesson-muted: light-dark(#485e54, #b4c6bb);
    --lesson-accent: light-dark(#195b3d, #9ed9b6);
    --lesson-accent-hover: light-dark(#12492f, #bfeacd);
    --lesson-on-accent: light-dark(#ffffff, #102c20);
    --lesson-focus: light-dark(#17654d, #a4dfbb);
    --lesson-border: light-dark(#cbdad2, #3c5148);
    --lesson-field: light-dark(#6f857b, #839c90);
    --lesson-surface: light-dark(#ffffff, #20312b);
    --lesson-paper: light-dark(#f8fbf9, #172720);
    --lesson-mint: light-dark(#e3f1e8, #263f32);
    --lesson-danger: light-dark(#a01936, #ffafbf);
    --lesson-masthead: #22323f;
    --lesson-masthead-text: #f5fbf7;
    --lesson-masthead-muted: #c6d7d0;
    --lesson-heading: clamp(1.8rem, 3.2vw, 2.5rem);
    --lesson-section: clamp(1.15rem, 2vw, 1.4rem);
    --lesson-control: 2.75rem;
    --lesson-radius: .25rem;
    font-family: 'Segoe UI', 'Malgun Gothic', '맑은 고딕', system-ui, sans-serif;
    line-height: 1.6;
  }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: var(--lesson-paper); color: var(--lesson-ink); word-break: keep-all; overflow-wrap: anywhere; }
  main > header {
    padding: clamp(1rem, 2.6vw, 2rem);
    border-radius: var(--lesson-radius);
    background: var(--lesson-masthead);
    color: var(--lesson-masthead-text);
  }
  main > header h1 { margin: 0; font-size: var(--lesson-heading); line-height: 1.2; letter-spacing: -.035em; }
  main > header p { margin: .5rem 0 0; color: var(--lesson-masthead-muted); }
  h2 { font-size: var(--lesson-section); line-height: 1.35; letter-spacing: -.025em; }
  a { color: var(--lesson-accent); text-underline-offset: .17em; }
  button, input, select, textarea { font: inherit; color: inherit; }
  button, select, input:not([type=checkbox], [type=radio]) { min-height: var(--lesson-control); }
  button, input:not([type=checkbox], [type=radio]), select, textarea {
    border: 1px solid var(--lesson-field);
    border-radius: var(--lesson-radius);
    background: var(--lesson-surface);
  }
  button { cursor: pointer; padding: .4rem .85rem; font-weight: 650; }
  button:enabled:hover { background: var(--lesson-mint); border-color: var(--lesson-accent); }
  button:disabled { cursor: default; opacity: .58; }
  button:is(.primary, .main) { background: var(--lesson-accent); border-color: var(--lesson-accent); color: var(--lesson-on-accent); }
  button:is(.primary, .main):enabled:hover { background: var(--lesson-accent-hover); }
  :focus-visible { outline: .1875rem solid var(--lesson-focus); outline-offset: .1875rem; }
  th { background: var(--lesson-mint); color: var(--lesson-muted); }
  [hidden] { display: none !important; }
`;
