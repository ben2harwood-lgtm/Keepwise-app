// Hands a shared screenshot to the scam checker in memory (contract with Team 5, docs/mobile/README.md).
// The app fills in the two placeholders, then runs this in the page. Only the checker page on the KeepWise site the
// app was built for gets the image; a newer share cancels an older one still waiting.
(function (origin, detail) {
  if (window.__kwShareImageTimer) clearTimeout(window.__kwShareImageTimer);
  var tries = 0;
  function go() {
    window.__kwShareImageTimer = 0;
    if (location.origin !== origin || location.pathname !== "/library/check") return;
    if (window.__kwShareImageReady === true) {
      window.dispatchEvent(new CustomEvent("kw:share-image", { detail: detail }));
      return;
    }
    if (++tries <= 20) window.__kwShareImageTimer = setTimeout(go, 500);
  }
  go();
})("__KW_ORIGIN__", { type: "image/jpeg", dataUrl: "data:image/jpeg;base64,__KW_JPEG__" });
