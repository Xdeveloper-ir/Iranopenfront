/**
 * Device-pixel-ratio used by the WebGL renderer for its backing store and all
 * screen<->world math. Capped at 2, then multiplied by the user's resolution
 * scale (settings: ui.resScale). Every renderer call site goes through this so
 * canvas size, camera math and text scaling stay on one coordinate system.
 */
export const RES_SCALE_KEY = "ui.resScale";
export function resScale(): number {
  try {
    const v = parseFloat(localStorage.getItem(RES_SCALE_KEY) ?? "1");
    return v > 0 && v <= 2 ? v : 1;
  } catch {
    return 1;
  }
}
export function renderDpr(): number {
  const base = Math.min(window.devicePixelRatio || 2, 2);
  return Math.max(0.3, Math.min(3, base * resScale()));
}
