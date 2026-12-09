// The global module can run before older frontends install their final registry.
// Embedded frontends may never define the full home-assistant shell.
const waitUntil = performance.now() + 3000;
function loadWhenReady() {
  if (!window.customElements.get("home-assistant") && performance.now() < waitUntil) {
    window.setTimeout(loadWhenReady, 250);
    return;
  }
  import("./nordic-flow-card.js");
}

loadWhenReady();
