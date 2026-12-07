/** Router walkthrough (KW163). Each step can be ticked; a tick always reads "Marked complete by you". */
export const ROUTER_STEPS = [
  {
    id: "note-current",
    text: "Write down the DNS addresses your router uses now and keep them somewhere private, so you can put them back.",
  },
  {
    id: "open-settings",
    text: "Open your router's settings page. The address and password are often on a sticker on the router.",
  },
  {
    id: "find-dns",
    text: "Find the DNS settings, often under Internet, WAN or LAN. Some broadband hubs don't let you change them. If yours doesn't, stop here: use your broadband provider's own filter, or set the filter on each device instead.",
  },
  {
    id: "enter-addresses",
    text: "Enter 1.1.1.3 and 1.0.0.3 for malware and adult content, or 1.1.1.2 and 1.0.0.2 for malware only. If there's an IPv6 DNS setting, enter 2606:4700:4700::1113 and 2606:4700:4700::1003 (or ::1112 and ::1002 for malware only).",
  },
  {
    id: "save-restart",
    text: "Save, restart the router, and wait about five minutes.",
  },
  {
    id: "check-again",
    text: "Run the browser set-up check again on home Wi-Fi.",
  },
] as const;

export const ROUTER_STEP_IDS = ROUTER_STEPS.map((step) => step.id);

export const ROUTER_UNDO = "To undo, put back the addresses you wrote down in the first step, save and restart the router.";

export const PHONE_STEPS = [
  {
    id: "android",
    title: "Android",
    text: "In Settings, find Private DNS (often under Network & internet or Connections), choose the provider hostname option and enter family.cloudflare-dns.com (or security.cloudflare-dns.com for malware only). The menu names vary by phone. It applies on Wi-Fi and mobile data, for apps that use the phone's own DNS.",
  },
  {
    id: "iphone",
    title: "iPhone and iPad",
    text: "Cloudflare suggests its free 1.1.1.1 app: open the menu, then Advanced, Connection options, DNS settings, and choose 1.1.1.1 for Families. Typing DNS addresses into Wi-Fi settings only covers that one Wi-Fi network, not mobile data.",
  },
] as const;
