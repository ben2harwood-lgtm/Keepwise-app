(function () {
  "use strict";
  const link = document.getElementById("member-plan");
  function update() {
    // H10 J01-4: a build without accounts (KW_ACCOUNTS not true) has no household plan to open, so no link.
    const accounts = window.KW_ACCOUNTS === true;
    link.hidden = !accounts;
    if (accounts && navigator.onLine === true) link.setAttribute("href", window.KW_SITE + "/library/household");
    else link.removeAttribute("href");
  }
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  window.addEventListener("pageshow", update);
  update();
})();
