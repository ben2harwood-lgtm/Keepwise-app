# DRAFT for Ben — Device checks

**User** An adult checking whether a family filter behaves as expected on home Wi-Fi and mobile data.

**Built** PR #43 (0d82dd6) added browser test loads, a reachability check and a comparison of two runs in `features/browser-check/logic/compare.ts` and `app/api/set-up-check/reference/route.ts`. PR #199 (3549098) added the claims hold in `lib/held-claims.ts`.

**Held** `features/browser-check/manifest.ts` keeps the check off. Simulated failures show how the code classifies a result. They cannot verify a family's device or router settings.

**Missing evidence** `docs/device-checks/KW162-SPIKE.md` calls for tests with the filter on, the filter off and a broken connection on both networks, using iPhone Safari, Android Chrome and a laptop. Adults need to explain the limits in their own words. The privacy notice needs to cover external image requests.

**Risk** An extension could block a test image. A parent might then assume the filter works in every app on every device.

**Decision for Ben** Should the first real-device trial assess a single browser and network at a time, deferring comparisons between networks?
