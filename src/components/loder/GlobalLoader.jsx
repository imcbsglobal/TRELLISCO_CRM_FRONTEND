import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import BarsLoader from "./BarsLoader";

// Shows the bars loader on EVERY page: whenever you open a page (or move to another one) it covers the screen until that
// page has finished loading its data. It needs no change in the pages themselves.
//
// Mount it ONCE, inside the router, e.g. in App.jsx:
//     <BrowserRouter>
//       <GlobalLoader />
//       <Routes> ... </Routes>
//     </BrowserRouter>

// Background calls that must never trigger the loader (polling etc.). Add patterns for your own.
const IGNORE = [/notification/i, /heartbeat/i, /\/ping\/?(\?|$)/i];
const MIN_SHOW_MS = 350;    // once shown, stay at least this long (no flicker)
const SETTLE_MS = 200;      // no data request for this long = the page has finished loading
const MAX_MS = 10000;       // safety: never stay longer than this

// ---- count the page-load (GET) requests that are in flight ----
let pending = 0;
const listeners = new Set();
const tell = () => listeners.forEach((fn) => fn());
const counts = (method, url) => String(method || "GET").toUpperCase() === "GET" && !IGNORE.some((re) => re.test(String(url)));
const begin = () => { pending += 1; tell(); };
const end = () => { pending = Math.max(0, pending - 1); tell(); };

if (typeof window !== "undefined" && !window.__logoLoaderPatched) {
  window.__logoLoaderPatched = true;

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const method = init?.method || (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET");
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!counts(method, url)) return realFetch(input, init);
    begin();
    return realFetch(input, init).finally(end);
  };

  // axios and other libraries use XMLHttpRequest
  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { this.__ll = counts(method, url); return open.call(this, method, url, ...rest); };
  XMLHttpRequest.prototype.send = function (...args) {
    if (this.__ll) { begin(); this.addEventListener("loadend", end, { once: true }); }
    return send.apply(this, args);
  };
}

export default function GlobalLoader() {
  const { pathname } = useLocation();
  const [show, setShow] = useState(false);

  useEffect(() => {
    // A page was opened: show the loader, then hide it once the data requests it started have all finished.
    setShow(true);
    const shownAt = Date.now();
    let settle = null;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(() => setShow(false), Math.max(0, MIN_SHOW_MS - (Date.now() - shownAt)));
    };
    const check = () => {
      clearTimeout(settle);
      if (pending === 0) settle = setTimeout(() => { if (pending === 0) finish(); }, SETTLE_MS);
    };
    listeners.add(check);
    check();                                   // pages that load nothing still hide after SETTLE_MS
    const cap = setTimeout(finish, MAX_MS);

    return () => { done = true; listeners.delete(check); clearTimeout(settle); clearTimeout(cap); };
  }, [pathname]);

  return show ? <BarsLoader fullscreen /> : null;
}