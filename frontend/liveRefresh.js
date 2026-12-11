export function startLiveRefresh(refresh, { interval = 10000, pauseWhileEditing = true } = {}) {
  let stopped = false;
  let refreshing = false;

  async function run() {
    if (stopped || document.hidden || refreshing) return;
    if (pauseWhileEditing && document.activeElement?.closest("form")) return;
    refreshing = true;
    try {
      await refresh();
    } catch {
      // Keep the current view and retry on the next refresh.
    } finally {
      refreshing = false;
    }
  }

  const onVisibilityChange = () => {
    if (!document.hidden) void run();
  };
  const timer = window.setInterval(() => void run(), interval);
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    stopped = true;
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}