// One active pointer at a time. Cancels never fire a hop.
export function bindInput(el, { down, up, cancel }) {
  let active = null;

  el.addEventListener('pointerdown', (e) => {
    if (active !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    active = e.pointerId;
    try {
      el.setPointerCapture(e.pointerId);
    } catch (err) { /* capture is best effort */ }
    e.preventDefault();
    down(e);
  });

  const end = (e) => {
    if (e.pointerId !== active) return;
    active = null;
    e.preventDefault();
    up(e);
  };
  el.addEventListener('pointerup', end);

  const abort = (e) => {
    if (e.pointerId !== active) return;
    active = null;
    cancel(e);
  };
  el.addEventListener('pointercancel', abort);
  el.addEventListener('lostpointercapture', abort);

  for (const type of ['contextmenu', 'selectstart', 'dblclick', 'gesturestart', 'gesturechange']) {
    el.addEventListener(type, (e) => e.preventDefault());
  }
  el.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  return {
    reset() {
      active = null;
    },
  };
}
