// From Uiverse.io by satyamchaudharydev - https://uiverse.io/satyamchaudharydev/ugly-bulldog-75
// MIT License, Copyright (c) satyamchaudharydev (satyam)
//
// Five coloured bars that stretch up and down. Use it anywhere something is loading.
//   <BarsLoader />              fills the space it is in (a page, a card, a side panel)
//   <BarsLoader fullscreen />   covers the whole screen

const CSS = `
.bl-wrap { display:grid; place-items:center; width:100%; min-height:50vh; }
.bl-wrap.full { position:fixed; inset:0; min-height:0; z-index:9999; background:#fff; }

.bl-loading {
  --speed-of-animation: 0.9s;
  --gap: 6px;
  --first-color: #4c86f9;
  --second-color: #49a84c;
  --third-color: #f6bb02;
  --fourth-color: #f6bb02;
  --fifth-color: #2196f3;
  display:flex; justify-content:center; align-items:center;
  width:100px; gap:6px; height:100px;
}
.bl-loading span {
  width:4px; height:50px;
  background:var(--first-color);
  animation:bl-scale var(--speed-of-animation) ease-in-out infinite;
}
.bl-loading span:nth-child(2) { background:var(--second-color); animation-delay:-0.8s; }
.bl-loading span:nth-child(3) { background:var(--third-color);  animation-delay:-0.7s; }
.bl-loading span:nth-child(4) { background:var(--fourth-color); animation-delay:-0.6s; }
.bl-loading span:nth-child(5) { background:var(--fifth-color);  animation-delay:-0.5s; }

@keyframes bl-scale {
  0%, 40%, 100% { transform:scaleY(0.05); }
  20% { transform:scaleY(1); }
}
@media (prefers-reduced-motion: reduce) { .bl-loading span { animation-duration:3s; } }
`;

export default function BarsLoader({ fullscreen = false, label = "Loading" }) {
  return (
    <div className={`bl-wrap${fullscreen ? " full" : ""}`} role="status" aria-live="polite" aria-label={label}>
      <style>{CSS}</style>
      <div className="bl-loading" aria-hidden="true">
        <span /><span /><span /><span /><span />
      </div>
    </div>
  );
}