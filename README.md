# StudyOS Stage 10 automated tests

Run from this folder's parent directory:

```bash
python -m unittest discover -s tests -p test_single_source.py -v
python tests/test_stage10_browser.py
node tests/test_service_worker.cjs
```

The browser integration test uses a lightweight IndexedDB test double to validate the app persistence contract and canonical schedule sync. It is not a substitute for the manual native IndexedDB/Service Worker acceptance checklist in `LOCAL_PWA_CHECKLIST.md`.

For a private exported user backup, an optional checksum/integrity check is available:

```bash
STUDYOS_USER_BACKUP=/path/to/studyos-student-backup.json python tests/test_backup_integrity.py
```

The backup file itself is not part of the public project archive.
