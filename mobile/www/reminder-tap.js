// Loaded on home and injected by the app into each subsequent main document.
// Old reminders included a member URL. Never navigate to a notification-supplied path.
(function () {
  "use strict";
  const plugins = window.Capacitor?.Plugins;
  if (!plugins?.LocalNotifications || window.kwReminderTap) return;
  window.kwReminderTap = true;
  async function listen() {
    await plugins.LocalNotifications.addListener("localNotificationActionPerformed", event => {
      const id = Number(event?.notification?.id);
      if (!Number.isInteger(id) || id < 1001 || id > 1012) return;
      openCheckIn();
    });
  }
  async function openCheckIn() {
    try {
      await plugins.StoreRules.openCheckIn();
    } catch {
      // The bundled home also offers a direct link if the bridge is unavailable.
      if (location.hostname === "localhost") location.href = "check-in.html";
    }
  }
  listen().catch(() => { window.kwReminderTap = false; });
})();
