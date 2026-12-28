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
      if (!Number.isInteger(id) || id < 1001 || id > 1036) return;
      // J01-9: the install's token from the reminder's own extra; the app opens check-in only if it matches.
      const token = event?.notification?.extra?.token;
      openCheckIn(typeof token === "string" ? token : "");
    });
  }
  async function openCheckIn(token) {
    try {
      await plugins.StoreRules.openCheckIn({ token });
    } catch {
      // The bundled home also offers a direct link if the bridge is unavailable.
      if (location.hostname === "localhost") location.href = "check-in.html";
    }
  }
  listen().catch(() => { window.kwReminderTap = false; });
})();
