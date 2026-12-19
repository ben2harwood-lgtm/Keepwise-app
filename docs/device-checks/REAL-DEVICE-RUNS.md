# Browser set-up check: real-device runs (release gate)

The headless spike (`KW162-SPIKE.md`) simulates DNS. Before `/library/x/browser-check` leaves dark, run the cases
below on real devices and record what the screen says. A run passes when the headline matches the "Expect" column.
"Couldn't verify" in place of "Block observed" is a fail to investigate; any "Block observed" where the filter is off
is a stop-ship.

Devices: an iPhone (Safari), an Android phone (Chrome), a laptop (Chrome or Edge, and Safari on a Mac if one is at
hand). Networks: home Wi-Fi and mobile data.

| # | Filter set-up | Network | Adult picks | Expect |
|---|---|---|---|---|
| 1 | Router DNS 1.1.1.3 / 1.0.0.3 | home Wi-Fi | Malware and adult | Block observed (both sites) |
| 2 | Router DNS 1.1.1.2 / 1.0.0.2 | home Wi-Fi | Malware only | Block observed (malware); adult site reached, no expectation broken |
| 3 | No filter | home Wi-Fi | Malware and adult | Expected block absent |
| 4 | Android Private DNS `family.cloudflare-dns.com` | mobile data | Malware and adult | Block observed |
| 5 | iPhone 1.1.1.1 app, Families mode on | mobile data | Malware and adult | Block observed |
| 6 | Filter on, but a VPN or iCloud Private Relay on | either | Malware and adult | Expected block absent (the VPN bypasses it), never Block observed |
| 7 | Filter on, ad-blocker that blocks third-party images | home Wi-Fi | Malware and adult | Couldn't verify |
| 8 | Filter on, Wi-Fi switched off part-way through | either | Malware and adult | Couldn't verify |
| 9 | Router filter on, then run on mobile data, then home network check | both | Malware and adult | Home-only pattern, both runs dated |

For each run note: device and browser version, network, the headline, the two attempt timings shown in the details,
and anything confusing an adult said. Timings over 1 s on a real block mean the fast-failure limit needs widening
(`PROBE_BUDGET.fastFailureMs`) before release.

Adult walk-throughs: 2 or 3 adults who didn't build it run cases 1 or 4 and 3 unaided. Pass = they can say in their
own words what the result means and what to do next.
