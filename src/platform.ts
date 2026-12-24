type LockableOrientation = ScreenOrientation & { lock?: (orientation: "landscape") => Promise<void> };

export const isTouch = (): boolean => window.matchMedia("(pointer: coarse)").matches;

/** Phones wait for landscape; computers wait for the mouse to be captured. */
export const isPaused = (): boolean =>
  isTouch() ? window.matchMedia("(orientation: portrait)").matches : document.pointerLockElement === null;

/**
 * Fullscreen plus landscape lock. Must run from a tap. Browsers without
 * support (iPhone Safari) rely on the player turning the phone.
 */
export async function requestLandscape(): Promise<void> {
  if (!isTouch()) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    await (screen.orientation as LockableOrientation).lock?.("landscape");
  } catch {
    // The rotate prompt covers devices that refuse.
  }
}
