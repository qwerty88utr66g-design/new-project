# StudyOS Student Planner v1.2.1

**Master workload and 2027 roadmap update — 31.12.2026**  
**Operational period:** 23.12.2026–31.05.2027 (160 dates)  
**Annual roadmap:** 01.01.2027–31.12.2027 (separate milestones)  
**Timezone:** `Asia/Tashkent`

## Preservation statement

This is an update of the existing StudyOS v1.2.1 application, not a replacement or redesign. The current interface, five workspaces, four ECA tracks, Python winter curriculum, Error Log, analytics, heatmap, timer, IndexedDB, JSON backup/restore and PWA architecture are retained. No new workspace or new mandatory product feature is introduced.

## The five existing workspaces

1. **Bugun** — date-specific tasks, schedule and focus timer.
2. **Kalendar** — 160-day calendar and date selection.
3. **Rejalar** — winter, school, no-school schedules, the 26-day Python curriculum and the separate 2027 annual roadmap.
4. **Faoliyatlar** — four existing ECA tracks plus Mathematics and English trackers.
5. **Natijalar** — Analytics, Error Log, backup and settings.

## Final daily workload

| Day type | Python / IOAI | Second ECA | Mathematics | English | Personal Writing |
|---|---:|---:|---:|---:|---:|
| Winter / no-school standard | 130 min | 45 min | 80 min M/W/F; 105 min Tue/Thu/Sat | 190 min | 30 min separate |
| School M/W/F | 90 min | 30 min (within 120-min morning block) | 80 min | 180 min | 30 min separate |
| School Tue/Thu/Sat | 120 min | none | 105 min circle | 180 min | 30 min separate |
| Sunday light | 60 min | none | 60 min review | 60 min review | 30 min |
| 01.01.2027 | optional review only | none | optional review | optional review | optional review; all untracked |
| 31.12.2026 | no tasks | none | no tasks | no tasks | no tasks; locked personal rest |

English includes the listening/course split specified in the Plans workspace. Personal Writing is not counted in the English 180/190-minute total. Optional tasks do not reduce progress when skipped.

## Date and history safeguards

- 23–30 December 2026 are historical dates. Their existing schedule blocks and user completion records are preserved.
- 31 December 2026 remains a locked personal full-rest date with zero scheduled blocks and zero completion penalty.
- The new workload begins 01 January 2027.
- 01 January is optional light review, not a required study day.
- The operational calendar remains 160 dates and ends 31 May 2027.
- June–December 2027 is a separate annual learning roadmap, not an extension of the daily calendar.
- PF-286 employee rest days are recorded, but school-day templates are not silently changed without the school's timetable confirmation. See `PENDING_VERIFICATION.md`.

## Canonical schedule and exports

- Canonical source: `canonical_schedule.json`
- Canonical SHA-256: see `source_manifest.json` and `SINGLE_SOURCE_OF_TRUTH.md`.
- Runtime injection: `schedule-source.js`
- Date exports: `calendar_160_days.csv`, `calendar_160_days.json`
- Timetable exports: `schedule_160_days.csv`, `schedule_160_days.json`, `schedule_blocks_160_days.csv`
- Winter curriculum: `winter_python_26_days.csv`
- Annual learning strategy: `ROADMAP_2027.md`
- Detailed operational calendar and plan: `StudyOS_Stage10_Yagona_Manba_Toliq_Reja_va_Kalendar.pdf`

All derived exports are regenerated from the canonical source. Do not edit CSV/JSON exports independently.

## Run the application

**Windows:** double-click `run_studyos.bat`.  
**macOS/Linux:** run `./run_studyos.sh`.  
Alternatively run `python -m http.server 8000` from the project folder and open `http://localhost:8000`.

Do not open `index.html` using `file://`. IndexedDB and Service Worker require HTTPS or localhost.

## Standalone HTML

`StudyOS_Stage10_Student_Planner_v1.2.1.html` is a single-file review copy with local CSS and JavaScript inlined. It is convenient for inspection. Installable offline PWA behaviour uses the full project package on localhost or HTTPS.

## Persistence and backup

IndexedDB database: `studyos-reliability`, version 2. It stores `appState`, `snapshots`, `meta` and `canonicalSchedule`. Local browser data is not cloud-synchronised. The update does not reset IndexedDB. Keep a JSON export outside the StudyOS folder and test restore in a separate browser profile when possible.

The user's 31.12.2026 backup is kept separately and is intentionally excluded from the public GitHub ZIP.

## Automated QA

```bash
python -m unittest discover -s tests -p 'test_single_source.py' -v
python tests/test_stage10_browser.py
node tests/test_service_worker.cjs
```

The browser integration test uses a lightweight IndexedDB adapter; it is not a substitute for native browser acceptance. See `LOCAL_PWA_CHECKLIST.md`. The user-backup checksum test can be run with `STUDYOS_USER_BACKUP=/path/to/backup.json python tests/test_backup_integrity.py`.

## GitHub Pages

Upload the contents of the full ZIP to the repository root, push the branch you intend to publish, then enable GitHub Pages from that branch and `/ (root)`. Use the HTTPS site URL. Follow `LOCAL_PWA_CHECKLIST.md` for an offline acceptance test.
