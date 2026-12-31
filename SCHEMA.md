# StudyOS v1.2.1 storage schema

## IndexedDB

- Database: `studyos-reliability`
- IndexedDB version: `2`
- Stores: `appState`, `snapshots`, `meta`, `canonicalSchedule`
- Canonical schedule key: `canonical`

The IndexedDB envelope version is distinct from the app's inner state schema. The current exported user backup has `appVersion: 1.2.1`, `schemaVersion: 3`, with an inner `state.schema: 2`.

## App state

The existing state retains:

- `records`: task completion, actual-time notes, quality/usefulness ratings and track identifiers.
- `customTasks`
- `errors`
- `reviews`
- `focusSessions`
- `settings` (including date overrides)
- `taskMeta`
- `pomodoro`

No new workspace or separate mandatory feature was introduced in this update.

## Canonical schedule

`canonical_schedule.json` is the authoritative calendar/schedule object. `schedule-source.js` embeds the same object and its SHA-256. IndexedDB `canonicalSchedule` stores that canonical source. User task backups do not replace the canonical schedule.

The operational date range remains 23.12.2026–31.05.2027 (160 dates). The January–December 2027 learning roadmap is separate from date-expanded daily schedule data.

## Backups and snapshots

JSON backups contain `backupVersion`, `appVersion`, `schemaVersion`, `exportedAt`, timezone, date range, checksum metadata and the full state. Snapshots retain the prior state before restore. Keep external backups outside the StudyOS folder.

## Checksum verification

- `sha256:` values use Web Crypto SHA-256 and require HTTPS or localhost.
- `fnv1a32:` values use deterministic FNV-1a fallback.
- Unknown checksum prefixes and mismatches are rejected.
- FNV-1a is an integrity check, not a cryptographic authenticity signature.

## Restore validation

Restore validates object/array shapes and collection limits before replacing state. A pre-import snapshot is written before replacement. The current user's backup has been checksum-verified and restore-tested; the private backup is not included in the public ZIP.
