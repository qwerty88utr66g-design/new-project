# Changelog — StudyOS v1.2.1

## Master workload and 2027 roadmap update — 31.12.2026

- Preserved the existing v1.2.1 application, five workspaces, four ECA tracks, existing components, IndexedDB schema and offline PWA structure.
- Preserved 23–30 December 2026 historical schedule blocks and user records. Kept 31 December locked as an empty personal rest day. The new workload begins 1 January 2027.
- Corrected winter/no-school second ECA to 45 minutes (Python/IOAI 130 + second ECA 45 = 175 minutes total).
- Corrected school morning ECA to 120 minutes: M/W/F Python/IOAI 90 + second ECA 30; Tue/Thu/Sat Python/IOAI 120.
- Set Mathematics to 80 minutes M/W/F, 105 minutes Tue/Thu/Sat (existing circle), and 60 minutes Sunday review.
- Set English to 180 minutes on school days (Listening 15 + core 115 + course/homework 50) and 190 minutes on winter/no-school days (core 115 + course/homework 75). Personal Writing is a separate 30-minute block.
- Updated Sunday and 1 January to light, non-overloaded schedules; optional items are not tracked as compulsory tasks.
- Added the separate January–December 2027 Python/AI, English/IELTS/SAT, Mathematics and four existing ECA development roadmaps inside the existing Plans workspace.
- Recorded Presidential Decree PF-286 work-calendar dates as official employment-calendar facts while keeping school schedule changes pending school confirmation.
- Regenerated canonical schedule runtime source, 160-day CSV/JSON exports, standalone HTML and integrity manifests.
- Added independent schedule-overlap and per-mode total diagnostics. Rotated the Service Worker cache key without changing the app version or IndexedDB schema.
- Updated tests for the final workload and added checks for the user's private backup checksum/restore. The private backup is excluded from the public source archive.

## Stage 10 baseline

- Introduced canonical JSON source and generated `schedule-source.js`.
- Preserved five workspaces and removed independent schedule-engine UI; schedule resolution remains internal.
- Retained IndexedDB, JSON backup/restore, Error Log, analytics, heatmap, timer and PWA shell.

## Final verification correction - 31.12.2026
- Daily and Calendar task views now read the selected date's canonical blocks directly, so tutoring-day 105-minute math and all weekday-specific intervals appear accurately.
- 2027 Personal Writing is a separate trackable 30-minute task; 01.01 optional review remains entirely untracked.
- Historical task semantics for 23-30 December are retained; user completion records are not rewritten.
- Calendar's '23-dekabrga qaytish' action now returns to the historical calendar start while the default app date remains 31 December.

- Daily calendar/task views resolve from the selected date's exact canonical blocks; 2027 Personal Writing is a separate tracked 30-minute task and 1-Jan optional review remains untracked.
- The initial selected date follows the Asia/Tashkent current date within the operational range; the historical calendar return button still jumps to 23-Dec.
