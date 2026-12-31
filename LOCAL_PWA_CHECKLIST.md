# Local PWA acceptance checklist

Automated simulations and the browser integration suite do not replace a real Chrome/Edge device check. Complete this checklist after running the project on localhost or HTTPS.

1. Run `run_studyos.bat` or `./run_studyos.sh`; open the localhost URL.
2. Open DevTools → Application → IndexedDB → `studyos-reliability`. Confirm stores `appState`, `snapshots`, `meta`, `canonicalSchedule`.
3. Open `canonicalSchedule` → key `canonical`; verify version `1.2.1` and the SHA-256 in `source_manifest.json`.
4. Open Natijalar → Backup/Settings and confirm IndexedDB status and canonical schedule sync.
5. Reload the page; confirm task completion, ratings, Error Log, review entries and focus history persist.
6. Export a JSON backup. Restore it in a separate test browser profile and confirm records return. Canonical schedule remains bundled and is not overwritten by the user's data backup.
7. DevTools → Application → Service Workers: confirm `service-worker.js` activates and controls the page. Cache name: `studyos-shell-v1.2.1-master-20261231`.
8. Set Network to Offline and reload. The app shell should render from cache. Navigate all five existing workspaces.
9. Re-enable network and reload.
10. Confirm the initial date follows Asia/Tashkent local today while within the operational range; on 31 December 2026 it opens the locked rest day. 23–30 December history remains visible in Kalendar.
11. Confirm 1 January 2027 shows optional light review with no mandatory completion penalty.
12. Confirm 10 March, 10 May, 18 May, 19 May and 22 May have pending school-calendar notices but no automatic mode change.
13. Verify 21–27 March spring break and 26–31 May no-school schedule.

Do not treat IndexedDB test adapters or Service Worker simulations as native device acceptance.
