# Privacy guard: follow-ups after PR 49

From Neon's two reviews of PR 49 (7 Dec 2026, /mnt/project-files/neon-privacy-guard-pr49*.md). PR 49 closed every
HIGH finding. These are open, for whoever owns `scripts/gate/privacy-guard.mjs` next.

## Missed loads (MED)

- Casts on the receiver that hide the element type in ways not yet stripped; structural `{ src }` parameters; a
  generic `T extends HTMLImageElement`.
- `Reflect.set(el, "src", url)`; `Object.assign(el, { ["src"]: url })` with a computed key.
- `setAttributeNS` with spread arguments; `new window.Audio(url)`; `setAttributeNode`; a bound or stored
  `setAttribute` (`const set = el.setAttribute.bind(el)`).
- Older gaps: `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `srcdoc` / `dangerouslySetInnerHTML`, CSS `url()` and
  `FontFace`, workers and service workers, `importScripts`, dynamic `import("https://…")`, JSX `<video>`, `<audio>`,
  `<source>`, `<embed>`, `<object>`, SVG `<image>` and `srcSet`; indirect `fetch.call`, `(window as any)["fetch"]`,
  `navigator["sendBeacon"]`, `new window.WebSocket`.

## False failures (LOW)

- `div.setAttribute(keyVar, …)` and `Object.assign(div, props)` on a plain element are listed as network loads.
- `input.src = "/local"` is listed as a route (form-style), though an image input only loads it.
- `<link rel="canonical">` / `rel="alternate"` `href` is listed though those relations don't fetch.
