// One active pointer at a time. Cancels never fire a hop.
export function bindInput(el, { down, up, cancel, move }) {
  let active = null;
  let from = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (active !== null) {
      // The first finger on the screen means that the one before is long gone, even if the phone never said so, as when
      // a call came in between.
      if (!e.isPrimary || e.pointerId === active) return;
      active = null;
      cancel(e);
    }
    active = e.pointerId;
    from = e;
    try {
      el.setPointerCapture(e.pointerId);
    } catch { /* capture is best effort */ }
    e.preventDefault();
    down(e);
  });
  // How far the finger has strayed from where it came down.
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId === active) move(Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY));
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
}
