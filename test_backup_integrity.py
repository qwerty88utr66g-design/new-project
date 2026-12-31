from pathlib import Path
import hashlib, json, os

path = Path(os.environ.get('STUDYOS_USER_BACKUP', ''))
if not path.is_file():
    raise SystemExit('STUDYOS_USER_BACKUP points to no backup file')
payload = json.loads(path.read_text(encoding='utf-8'))
state_json = json.dumps(payload['state'], ensure_ascii=False, separators=(',', ':'))
actual = 'sha256:' + hashlib.sha256(state_json.encode('utf-8')).hexdigest()
assert actual == payload.get('checksum'), (actual, payload.get('checksum'))
records = payload['state']['records']
assert len(records) == 22
assert sorted({r['date'] for r in records.values()}) == ['2026-12-23','2026-12-24','2026-12-25','2026-12-27','2026-12-28','2026-12-29','2026-12-30']
print(json.dumps({'status':'PASS','checksum':actual,'records':len(records),'historical_range':'2026-12-23..2026-12-30; 26-Dec has no recorded tasks'},ensure_ascii=False,indent=2))
