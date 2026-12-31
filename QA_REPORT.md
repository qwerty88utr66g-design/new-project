# QA Report - StudyOS v1.2.1

## Single Source of Truth
- Canonical file: `canonical_schedule.json`
- Canonical SHA-256: `feb3f83f8129e54fb308ec963e7024f8466bd9d2ff0d8c42ceb08c00883a738c`
- Operational period: 23.12.2026-31.05.2027 (160 consecutive dates), timezone Asia/Tashkent.
- Annual roadmap: 01.01.2027-31.12.2027, separate from the operational calendar.

## Final workload verified
- Winter/no-school: Python/IOAI 130 + second ECA 45 = 175 ECA minutes; Mathematics 80 min Monday/Wednesday/Friday and 105 min Tuesday/Thursday/Saturday; English 190 min; Personal Writing separate 30 min.
- School: Monday/Wednesday/Friday Python/IOAI 90 + second ECA 30 (120-minute morning block); Tuesday/Thursday/Saturday Python/IOAI 120. Mathematics 80/105 min; English 180 min (Listening 15 + core 115 + course/homework 50); Personal Writing separate 30 min.
- Sunday: Python 60, Mathematics 60, English review 60, Personal Writing 30, weekly review 20; no second ECA. Optional reading remains untracked.
- 01 January: optional light review only, with no required completion tasks. 31 December: locked, empty personal rest day.

## Historical user backup restored and verified
- Original backup checksum: **PASS**.
- 22 original completed records restored in an isolated Chromium run.
- Total manually reported actual duration: **1,645 minutes (27 hours 25 minutes)**.
- Recorded dates: 23, 24, 25, 27, 28, 29 and 30 December. 26 December has no record in the supplied backup; no record was invented.
- The private backup is delivered separately and excluded from the public GitHub ZIP.

## Automated QA
- Canonical unit tests: **21/21 PASS**.
- Chromium integration: **23/23 PASS**. This includes dynamic Asia/Tashkent date selection, date-specific canonical blocks, correct 80/105-minute mathematics, separate 2027 Personal Writing, untracked 1-Jan review, exact task counts, 22-record backup restore, protected historical calendar navigation, mobile layout and no runtime errors.
- Service Worker simulation: **6/6 PASS**.
- Total automated checks: **50/50 PASS**.
- Canonical schedule engine: 160 unique dates, zero overlaps and zero diagnostics issues.

## Deliverables verification
- PDF: **22 pages**, rendered in pdfium at 140 DPI and visually inspected.
- Standalone HTML: CSS/JavaScript inlined, no external script or stylesheet dependencies, and matching canonical SHA-256.
- Full source package includes the existing PWA entry point, runtime modules, canonical data, exports, tests, documentation and generated previews.

## Native PWA acceptance - user-device step still required
The automated browser suite uses an IndexedDB test adapter and the Service Worker suite is a simulation. Actual Chrome/Edge IndexedDB persistence, install prompt, app launch and offline navigation still require testing on a user device using localhost or HTTPS. See `LOCAL_PWA_CHECKLIST.md`.

## Pending school/official verification
PF-286 employment-calendar dates are documented as employment-calendar facts, not assumed school holidays. 10-Mar, 10-May, 18-May, 19-May and 22-May remain pending school timetable confirmation. Grade 9 exam dates 25-31 May and religious holiday dates remain pending official/school confirmation. The baseline school-day schedule is not silently changed.
