// Calls onExpire after `minutes` without a click, key press, touch or scroll (NFR-07).
export const startInactivityTimer = (minutes, onExpire) => {
  let timer;
  const restart = () => {
    clearTimeout(timer);
    timer = setTimeout(onExpire, minutes * 60_000);
  };
  ['click', 'keydown', 'pointerdown', 'scroll'].forEach((name) => document.addEventListener(name, restart, { passive: true }));
  restart();
};
