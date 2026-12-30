function isReducedMotion() {
  if (typeof window === "undefined") return false;
  return (
    document.documentElement.classList.contains("xw-reduce-motion") ||
    localStorage.getItem("xw-reduce-motion") === "1" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  );
}

function haptic(kind = "light") {
  if (isReducedMotion()) return;
  try {
    const webApp = window.Telegram?.WebApp;
    const supported = webApp && (
      typeof webApp.isVersionAtLeast === "function"
        ? webApp.isVersionAtLeast("6.1")
        : parseFloat(webApp.version || "0") >= 6.1
    );
    if (supported && webApp.HapticFeedback?.impactOccurred) {
      webApp.HapticFeedback.impactOccurred(kind);
      return;
    }
  } catch {}
  try {
    const activation = navigator.userActivation;
    if (activation && !activation.hasBeenActive) return;
    navigator.vibrate?.(kind === "heavy" ? 18 : kind === "medium" ? 11 : 6);
  } catch {}
}

export { haptic };
