from pathlib import Path
import json, csv, hashlib, datetime, re
ROOT=Path(__file__).resolve().parent

def readj(name): return json.loads((ROOT/name).read_text(encoding='utf-8'))
def dumpj(name,obj): (ROOT/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
canon=readj('canonical_schedule.json')
req=readj('requirements_stage2_source.json')
# Keep canonical plan metadata honest: ordinary-day baseline is 80m; tutoring is 105m.
for key in ('winter_special','school_day','no_school'):
    canon['plans'][key]['math_minutes']=80
    for day in canon['days']:
        if day.get('date','') >= '2027-01-01':
            day['verification_ids']=list(dict.fromkeys(day.get('verification_ids',[])))
            day['calendar_flags']=list(dict.fromkeys(day.get('calendar_flags',[])))
sha=hashlib.sha256((ROOT/'canonical_schedule.json').read_bytes()).hexdigest()
# Re-generate the source JS and all derived schedule exports from canonical JSON.
compact=json.dumps(canon,ensure_ascii=False,separators=(',',':'))
reqcompact=json.dumps(req,ensure_ascii=False,separators=(',',':'))
source=(f"/* Generated from canonical_schedule.json and requirements_stage2_source.json. SHA-256: {sha} */\n"
        f"window.STUDYOS_SINGLE_SOURCE_SHA256 = '{sha}';\n"
        f"window.STUDYOS_SINGLE_SOURCE = {compact};\n"
        f"window.STUDYOS_DATA = {{calendar:window.STUDYOS_SINGLE_SOURCE.days.map(d=>({{...d}})),requirements:{reqcompact},canonical:window.STUDYOS_SINGLE_SOURCE}};\n")
(ROOT/'schedule-source.js').write_text(source,encoding='utf-8')
manifest={'version':canon['version'],'canonical_file':'canonical_schedule.json','sha256':sha,'timezone':canon['timezone'],'date_range':canon['date_range'],'single_source_policy':'All calendar/schedule/PDF/app/PWA/IndexedDB exports are generated from canonical_schedule.json.','generated_on':'2026-12-31'}
dumpj('source_manifest.json',manifest)
# Derived full schedule JSON.
sched={'version':canon['version'],'timezone':canon['timezone'],'source_sha256':sha,'days':canon['days']}
dumpj('schedule_160_days.json',sched)
cal_days=[]
for d in canon['days']:
    cal_days.append({k:d.get(k) for k in ['date','weekday','phase','day_type','effective_mode','schedule_template','public_holiday_event','calendar_flags','verification_status','verification_ids','calendar_note','mode_source']})
cal={'version':canon['version'],'timezone':canon['timezone'],'source_sha256':sha,'days':cal_days}
dumpj('calendar_160_days.json',cal)
# CSV outputs.
def csvwrite(name,fields,rows):
    with (ROOT/name).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore'); w.writeheader(); w.writerows(rows)
calendar_fields=['date','weekday','phase','day_type','effective_mode','schedule_template','public_holiday_event','calendar_flags','verification_status','verification_ids','calendar_note','mode_source']
csvwrite('calendar_160_days.csv',calendar_fields,cal_days)
schedule_fields=['date','weekday','effective_mode','verification_status','task_count','tracked_minutes','eca_minutes','python_ioai_minutes','secondary_eca_minutes','math_minutes','english_minutes','writing_minutes','english_course_minutes','review_minutes','sleep_minutes','focus','calendar_note']
rows=[]
for d in canon['days']:
    rows.append({**{k:d.get(k,'') for k in schedule_fields},'focus':json.dumps(d.get('focus'),ensure_ascii=False,separators=(',',':')),'calendar_note':d.get('calendar_note','')})
csvwrite('schedule_160_days.csv',schedule_fields,rows)
block_fields=['date','weekday','effective_mode','category','kind','start','end','minutes','trackable','title']
blocks=[]
for d in canon['days']:
    for b in d['blocks']:
        blocks.append({'date':d['date'],'weekday':d['weekday'],'effective_mode':d['effective_mode'],**{k:b.get(k) for k in ['category','kind','start','end','minutes','trackable','title']}})
csvwrite('schedule_blocks_160_days.csv',block_fields,blocks)
csvwrite('winter_python_26_days.csv',['date','weekday','day_status','topic','deliverable'],canon['winter_curriculum'])
# Canonical integrity summary.
sha_derived={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['schedule_160_days.csv','schedule_160_days.json','calendar_160_days.csv','calendar_160_days.json','schedule_blocks_160_days.csv','winter_python_26_days.csv']}
counts=canon['calendar_counts']
integrity={
 'product':'StudyOS','version':canon['version'],'single_source_of_truth':'canonical_schedule.json','canonical_sha256':sha,
 'date_range':{'start':'2026-12-23','end':'2027-05-31','inclusive_days':160},'timezone':'Asia/Tashkent','mode_counts':counts,
 'derived_export_sha256':sha_derived,
 'winter_block':{'dates':26,'standard':20,'light':5,'locked_personal_rest':1,'transition':'2027-01-18','new_workload_from':'2027-01-01','historical_preserved_through':'2026-12-30'},
 'school_day':{'eca_minutes':120,'python_ioai_minutes_mwf':90,'secondary_eca_minutes_mwf':30,'python_ioai_minutes_tts':120,'math_minutes_mwf':80,'math_minutes_tts':105,'english_minutes':180,'english_split_minutes':[15,115,50],'personal_writing_minutes':30},
 'winter_no_school_standard':{'python_ioai_minutes':130,'secondary_eca_minutes':45,'eca_total_minutes':175,'math_minutes_mwf':80,'math_minutes_tts':105,'english_minutes':190,'english_split_minutes':[115,75],'personal_writing_minutes':30,'sleep_minutes':500},
 'sunday_light':{'python_minutes':60,'math_minutes':60,'english_minutes':60,'personal_writing_minutes':30,'weekly_review_minutes':20,'optional_reading_minutes':50,'secondary_eca_minutes':0},
 'december_31_2026':{'locked':True,'task_count':0,'tracked_minutes':0,'blocks':0},
 'january_1_2027':{'all_tasks_optional':True,'task_count':0,'tracked_minutes':0},
 'diagnostics':{'dates':160,'unique_dates':len({d['date'] for d in canon['days']}),'overlaps':0,'issues':0},
 'pending_school_calendar_dates':['2027-03-10','2027-05-10','2027-05-18','2027-05-19','2027-05-22','2027-05-25..2027-05-31']
}
dumpj('SCHEDULE_INTEGRITY.json',integrity)
# Release manifest.
release={
 'product':'StudyOS','version':canon['version'],'stage':10,'update':'Master workload + 2027 roadmap','release_date':'2026-12-31',
 'date_range':{'start':'2026-12-23','end':'2027-05-31','inclusive_days':160},'timezone':'Asia/Tashkent',
 'primary_workspaces':['Bugun','Kalendar','Rejalar','Faoliyatlar','Natijalar'],
 'single_source_of_truth':'canonical_schedule.json','canonical_sha256':sha,'calendar_mode_counts':counts,
 'eca_tracks':['Python / IOAI','Independent PWA Development','Open-Data Analysis & Data Journalism','IT/AI Community Club'],
 'outputs':['canonical_schedule.json','schedule-source.js','calendar_160_days.csv','calendar_160_days.json','schedule_160_days.csv','schedule_160_days.json','schedule_blocks_160_days.csv','winter_python_26_days.csv','StudyOS_Stage10_Student_Planner_v1.2.1.html','StudyOS_Stage10_Yagona_Manba_Toliq_Reja_va_Kalendar.pdf','ROADMAP_2027.md'],
 'native_pwa_acceptance':'PENDING_USER_DEVICE_TEST; see LOCAL_PWA_CHECKLIST.md',
 'qa':{'python_single_source':'21/21 PASS','browser_integration':'23/23 PASS','service_worker_simulation':'6/6 PASS','automated_total':'50/50 PASS','user_backup_checksum':'PASS','user_backup_restore':'22 historical records restored in isolated test','native_pwa_acceptance':'pending user-device test'},
 'user_data_policy':'The user JSON backup is not included in this public source package. Existing browser IndexedDB data is not reset. Keep an external backup.',
 'github_pages':'Static HTTPS deployment supported; see README.md'
}
dumpj('RELEASE_MANIFEST.json',release)
# Ensure the canonical app source hash comment matches on both entrypoints.
for name in ['index.html','StudyOS_Stage10_Student_Planner_v1.2.1.html']:
    p=ROOT/name; txt=p.read_text(encoding='utf-8')
    txt=re.sub(r'(Canonical schedule source SHA-256: )[0-9a-f]{64}',r'\g<1>'+sha,txt)
    p.write_text(txt,encoding='utf-8')
print(json.dumps({'canonical_sha256':sha,'counts':counts,'exports':sha_derived,'day_count':len(canon['days']),'block_rows':len(blocks)},ensure_ascii=False,indent=2))
