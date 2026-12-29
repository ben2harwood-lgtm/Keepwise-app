/** Router walkthrough (KW163). Each step can be ticked; a tick always reads "Marked complete" (anyone using this browser may have ticked it, CLM-422-708). The settings are found before they are written down (Astra roll-109 dashboard words). */
export const ROUTER_STEPS = [
  {
    id: "open-settings",
    text: "Open your router’s settings page. The address and password are often on a sticker on the router.",
  },
  {
    id: "find-dns",
    text: "Find the DNS settings, often under Internet, WAN or LAN. Some broadband hubs don’t let you change them. If yours doesn’t, stop here: use your broadband provider’s own filter, or set the filter on each device instead.",
  },
  {
    id: "note-current",
    text: "Before you change anything, write down which DNS option is chosen now (such as automatic, your provider’s DNS or custom) and any addresses it shows. Keep this somewhere private, so you can choose the same option and addresses again.",
  },
  {
    id: "enter-addresses",
    text: "Enter 1.1.1.3 and 1.0.0.3 for malware and adult content, or 1.1.1.2 and 1.0.0.2 for malware without adult content. If there’s an IPv6 DNS setting, enter 2606:4700:4700::1113 and 2606:4700:4700::1003 (or 2606:4700:4700::1112 and 2606:4700:4700::1002 for malware without adult content).",
  },
  {
    id: "save-restart",
    text: "Save the settings. Some routers restart to apply them.",
  },
  {
    id: "check-again",
    text: "Run the browser set-up check again on home Wi-Fi. If nothing has changed, wait a few minutes and run it again.",
  },
] as const;

/** Shown before the router and phone steps (Astra roll-109 Q03 J01-2): BT says its controls work only through its own DNS. */
export const DNS_WARNING = "Check whether your broadband’s or device’s existing parental controls rely on their own DNS settings. Changing DNS could switch those controls off. Keep your current settings until you know what the new filter covers.";

export const ROUTER_STEP_IDS = ROUTER_STEPS.map((step) => step.id);

export const ROUTER_UNDO = "To undo, choose the DNS option you wrote down before changing anything. If that was Automatic or your provider’s DNS, choosing it again is enough: don’t type in the addresses it showed. Put back the addresses you noted only if the option was custom. Then save the settings.";

export const PHONE_STEPS = [
  {
    id: "android",
    source: "android",
    title: "Android",
    text: "On Android 9 or later, in Settings, find Private DNS (often under Network & internet or Connections), choose the provider hostname option and enter family.cloudflare-dns.com (or security.cloudflare-dns.com for malware without adult content), then tap Save. The menu names vary by phone. It applies on Wi-Fi and mobile data, for apps that use the phone’s own DNS.",
  },
  {
    id: "iphone",
    source: "ios",
    title: "iPhone and iPad",
    text: "Install Cloudflare’s 1.1.1.1: Faster Internet app, install its VPN profile and turn it on so it shows Connected. Then tap the menu button, then Advanced and Connection options, and under DNS settings, then 1.1.1.1 for Families, choose the filter you want. Check the app still shows Connected. Typing DNS addresses into Wi-Fi settings only covers the Wi-Fi network you’re connected to, not mobile data.",
  },
] as const;
