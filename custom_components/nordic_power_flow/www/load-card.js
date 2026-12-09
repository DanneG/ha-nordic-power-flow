// Older HA frontends may replace the custom-element registry while starting up.
// Import the card only after the actual HA application has registered its shell.
function loadWhenReady() {
  if (!window.customElements.get("home-assistant")) {
    window.setTimeout(loadWhenReady, 500);
    return;
  }
  import("./nordic-flow-card.js");
}

loadWhenReady();
