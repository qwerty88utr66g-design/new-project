# Single Source of Truth

- Canonical file: `canonical_schedule.json`
- SHA-256: `feb3f83f8129e54fb308ec963e7024f8466bd9d2ff0d8c42ceb08c00883a738c`
- Timezone: `Asia/Tashkent`
- Operational range: `2026-12-23` to `2027-05-31` inclusive (160 dates).
- Annual roadmap: `2027-01-01` to `2027-12-31`, stored separately from the daily operational calendar.

All schedule representations, CSV/JSON exports and runtime source are generated from the canonical JSON. The application loads `schedule-source.js`, which embeds the same object and SHA-256; IndexedDB stores the same canonical object in `canonicalSchedule` under key `canonical`.

Historical safeguards: 23–30 December 2026 remain unchanged; 31 December remains a locked, empty personal rest day. New workload rules apply from 1 January 2027.

Do not edit derived exports independently. Update canonical JSON/build logic, regenerate all exports and runtime source, then run the full QA suite.
