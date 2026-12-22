// Next links and history writes can change pages without invoking the native
// navigation delegate. Use a document load for entry to a locked area so the
// same native decision runs for a tap, a redirect or a direct navigation.
(() => {
  "use strict";
  if (window !== window.top || location.protocol !== "https:" ||
      location.hostname === "localhost" || window.kwLockNavigation) return;
  window.kwLockNavigation = true;

  function guarded(value) {
    if (value == null) return null;
    const url = new URL(value, location.href);
    if (url.origin !== location.origin) return null;
    let path = url.pathname;
    try {
      for (let i = 0; i < 3 && path.includes("%"); i++) path = decodeURIComponent(path);
    } catch { return url.href; }
    const parts = [];
    for (const segment of path.toLowerCase().split(/[\\/]+/)) {
      if (!segment || segment === ".") continue;
      if (segment === "..") parts.pop();
      else parts.push(segment);
    }
    const route = "/" + parts.join("/");
    return route === "/library" || route.startsWith("/library/household") || route === "/code-word"
      ? url.href : null;
  }

  // Keep Next from prefetching a member page into a public document. An
  // intentional abort also makes a router navigation fall back to a full load.
  const fetchPage = window.fetch;
  if (fetchPage) window.fetch = function (input, options) {
    const target = guarded(input?.url ?? input);
    if (target && new URL(target).pathname !== location.pathname &&
        (options?.method ?? input?.method ?? "GET").toUpperCase() === "GET") {
      return Promise.reject(new DOMException("Document navigation required", "AbortError"));
    }
    return fetchPage.apply(this, arguments);
  };

  document.addEventListener("click", event => {
    const url = guarded(event.target.closest?.("a[href]")?.href);
    if (!url || new URL(url).pathname === location.pathname) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(url);
  }, true);

  for (const method of ["pushState", "replaceState"]) {
    const original = history[method];
    history[method] = function (...args) {
      const url = guarded(args[2]);
      if (url && new URL(url).pathname !== location.pathname) {
        if (method === "replaceState") location.replace(url);
        else location.assign(url);
        return;
      }
      return original.apply(this, args);
    };
  }
})();
