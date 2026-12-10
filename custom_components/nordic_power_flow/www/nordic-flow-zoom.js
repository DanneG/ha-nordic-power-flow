// Keep the map's own coordinate system while changing the visible rectangle.
const MAX_ZOOM = 4;
const BUTTON_STEP = 1.5;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function enableMapNavigation(svg, controls) {
  const { width, height } = svg.viewBox.baseVal;
  const pointers = new Map();
  let scale = 1;
  let x = 0;
  let y = 0;
  let gesture;
  let dragged = false;

  function show(zoom, left, top) {
    scale = zoom;
    const w = width / scale, h = height / scale;
    x = clamp(left, 0, width - w);
    y = clamp(top, 0, height - h);
    svg.setAttribute("viewBox", [x, y, w, h].join(" "));
    svg.dataset.zoomed = String(scale > 1);
    controls.in.setAttribute("aria-disabled", String(scale >= MAX_ZOOM));
    controls.out.setAttribute("aria-disabled", String(scale <= 1));
    controls.reset.setAttribute("aria-disabled", String(scale <= 1));
  }

  // u and v are fractions of the viewport. Keep the same geographic point under the pointer.
  function zoomBy(factor, u = .5, v = .5) {
    const next = clamp(scale * factor, 1, MAX_ZOOM);
    const change = 1 / scale - 1 / next;
    show(next, x + width * u * change, y + height * v * change);
  }

  controls.in.addEventListener("click", () => zoomBy(BUTTON_STEP));
  controls.out.addEventListener("click", () => zoomBy(1 / BUTTON_STEP));
  controls.reset.addEventListener("click", () => show(1, 0, 0));
  show(1, 0, 0);

  svg.addEventListener("wheel", event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const box = svg.getBoundingClientRect();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.height : 1;
    const factor = Math.exp(-clamp(event.deltaY * unit, -300, 300) * .004);
    zoomBy(factor, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  }, { passive: false });

  function touchGeometry() {
    const [a, b] = pointers.values();
    if (!b) return { midX: a.x, midY: a.y, distance: 0 };
    return {
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }

  function startGesture() {
    const { midX, midY, distance } = touchGeometry();
    const box = svg.getBoundingClientRect();
    gesture = {
      scale, midX, midY, distance,
      anchorX: x + (midX - box.left) / box.width * width / scale,
      anchorY: y + (midY - box.top) / box.height * height / scale,
    };
  }

  svg.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    dragged = pointers.size > 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    // Capture on the actual hit target so a normal tap still selects its connection.
    event.target.setPointerCapture(event.pointerId);
    startGesture();
  });
  svg.addEventListener("pointermove", event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const { midX, midY, distance } = touchGeometry();
    if (!dragged && Math.hypot(midX - gesture.midX, midY - gesture.midY) < 5) return;
    dragged = true;
    svg.dataset.dragging = "true";
    const next = gesture.distance > 0
      ? clamp(gesture.scale * distance / gesture.distance, 1, MAX_ZOOM)
      : gesture.scale;
    const box = svg.getBoundingClientRect();
    const u = (midX - box.left) / box.width, v = (midY - box.top) / box.height;
    show(next, gesture.anchorX - u * width / next, gesture.anchorY - v * height / next);
  });

  function endPointer(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) startGesture();
    else delete svg.dataset.dragging;
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    svg.addEventListener(type, endPointer);
  }
  // One finger on the overview scrolls the dashboard. Reserve a two-finger gesture for the map.
  svg.addEventListener("touchstart", event => {
    if (event.touches.length >= 2 && event.cancelable) event.preventDefault();
  }, { passive: false });
  svg.addEventListener("click", event => {
    if (dragged && event.detail > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  svg.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = (event.shiftKey ? .4 : .12) / scale;
    switch (event.key) {
      case "+": case "=": zoomBy(BUTTON_STEP); break;
      case "-": zoomBy(1 / BUTTON_STEP); break;
      case "Home": case "0": show(1, 0, 0); break;
      case "ArrowLeft": case "ArrowRight": case "ArrowUp": case "ArrowDown": {
        if (scale === 1) return;
        const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
        const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
        show(scale, x + dx * width * step, y + dy * height * step);
        break;
      }
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  });

  svg.addEventListener("focusin", event => {
    if (scale === 1 || !event.target.matches(".nfm-route:focus-visible, .nfm-zone-select:focus-visible")) return;
    // A user tabbing through connections should see the newly focused connection.
    const bounds = event.target.getBBox();
    const cx = bounds.x + bounds.width / 2, cy = bounds.y + bounds.height / 2;
    const w = width / scale, h = height / scale;
    if (cx < x || cx > x + w || cy < y || cy > y + h) show(scale, cx - w / 2, cy - h / 2);
  });
  return () => {
    pointers.clear();
    dragged = false;
    delete svg.dataset.dragging;
  };
}
