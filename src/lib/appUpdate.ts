/**
 * Shows a new version as soon as the browser has it.
 *
 * The app opens from the copy kept on the device and fetches an update in the background. Without
 * this, people saw the old version for the whole visit, and the new one only the next time.
 */

/** Right after opening, nobody is in the middle of something yet. */
const JUST_OPENED = 20_000;

export function showUpdates() {
  if (!('serviceWorker' in navigator)) return;

  const openedAt = Date.now();
  let hasVersion = navigator.serviceWorker.controller !== null;
  let isWaiting = false;
  let typedOn: string | null = null;

  /** Starting again now would lose something. */
  const isBusy = () =>
    typedOn === location.pathname ||
    location.pathname.startsWith('/onboarding') ||
    document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;

  const show = () => {
    if (isWaiting && !isBusy()) location.reload();
  };

  window.addEventListener('input', () => { typedOn = location.pathname; }, true);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first visit has no older version to replace.
    if (!hasVersion) {
      hasVersion = true;
      return;
    }
    isWaiting = true;
    if (document.hidden || Date.now() - openedAt < JUST_OPENED) show();
  });

  // Phones keep an app open for days: look for an update on coming back, show it on leaving.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) show();
    else navigator.serviceWorker.getRegistration().then(registration => registration?.update()).catch(() => undefined);
  });
}
