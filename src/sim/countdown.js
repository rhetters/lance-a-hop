// Three, two, one, go. It is asked every frame, and says each of them once: a number, 0 for go, or null.
// `passed` is the seconds since the start, less than nothing before it.
export function createCountdown(most) {
  let told = Infinity;
  return (passed) => {
    const left = Math.max(0, Math.ceil(-passed));
    if (left >= told || left >= most) return null;
    told = left;
    // Whoever comes back later has missed it.
    return left === 0 && passed > 1 ? null : left;
  };
}
