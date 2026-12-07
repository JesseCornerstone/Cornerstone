(function () {
  "use strict";

  // TEMPORARY CLIENT DEMO: set this back to false to restore the paywall.
  var CLIENT_DEMO_MODE = true;

  // Keep this marker non-writable so every council page uses the same mode.
  Object.defineProperty(window, "__LOT_WISE_PAYWALL_ENABLED__", {
    value: !CLIENT_DEMO_MODE,
    writable: false,
    configurable: false
  });

  var root = document.documentElement;
  if (CLIENT_DEMO_MODE) {
    root.classList.add("lot-wise-demo-mode");

    // Prevent the initially-active gate (and purchase-only disclaimer copy)
    // from flashing while the council module is loading.
    var demoStyle = document.createElement("style");
    demoStyle.textContent =
      "html.lot-wise-demo-mode #accessGate," +
      "html.lot-wise-demo-mode [data-paywall-copy]{display:none!important}";
    (document.head || root).appendChild(demoStyle);
  }

  root.dataset.theme = "dark";
  root.style.colorScheme = "dark";

  try {
    window.localStorage.removeItem("lot_wise_theme");
  } catch {
    // Dark mode still applies when storage is unavailable.
  }
})();
