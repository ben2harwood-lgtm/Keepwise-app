(function () {
  "use strict";
  const link = document.getElementById("member-plan");
  function update() {
    if (navigator.onLine === true) link.setAttribute("href", window.KW_SITE + "/library/household");
    else link.removeAttribute("href");
  }
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  window.addEventListener("pageshow", update);
  update();
})();
