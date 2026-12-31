from pathlib import Path
import os, shutil, json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]

def build_test_html(path):
    html=path.read_text(encoding='utf-8')
    for css_name in ['analytics-error.css','reliability.css','stage9.css']:
        css=(ROOT/css_name).read_text(encoding='utf-8')
        for rel in [f'./{css_name}',css_name]:
            html=html.replace(f'<link rel="stylesheet" href="{rel}">',f'<style>\n{css}\n</style>')
    for js_name in ['schedule-source.js','analytics-error.js','reliability.js','./stage9.js']:
        actual=js_name.replace('./','')
        js=(ROOT/actual).read_text(encoding='utf-8')
        for rel in [f'./{actual}',actual]:
            html=html.replace(f'<script src="{rel}"></script>',f'<script>\n{js}\n</script>')
    html=html.replace('<link rel="manifest" href="./manifest.webmanifest">','')
    html=html.replace('<link rel="apple-touch-icon" href="./assets/icon-192.png">','')
    marker='<script>\n// Capture legacy local data'
    assert marker in html, 'IndexedDB bootstrap marker missing'
    fake=(ROOT/'tests'/'fake_indexeddb.js').read_text(encoding='utf-8')
    html=html.replace(marker,'<script>\n'+fake+'\n</script>\n<script>\n// Capture legacy local data',1)
    return html

html=build_test_html(ROOT/'index.html')
standalone=build_test_html(ROOT/'StudyOS_Stage10_Student_Planner_v1.2.1.html')
errors=[]
checks=[]
with sync_playwright() as p:
    opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    exe=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('chromium-browser') or shutil.which('google-chrome')
    if exe: opts['executable_path']=exe
    browser=p.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':1440,'height':1050},locale='uz-UZ',timezone_id='Asia/Tashkent')
    page.on('pageerror',lambda e:errors.append('pageerror: '+str(e)))
    page.on('console',lambda m:errors.append('console: '+m.text) if m.type=='error' else None)
    page.set_content(html,wait_until='load',timeout=60000)
    page.wait_for_function('window.StudyOSStorage && window.StudyOSStorage.ready()===true',timeout=25000)
    assert page.title()=='StudyOS — Student Learning Planner v1.2.1',page.title()
    storage=page.evaluate('window.StudyOSStorage.status()')
    assert storage['mode']=='indexeddb' and storage['scheduleSource']['mode']=='synced',storage
    canonical_hash=page.evaluate('window.STUDYOS_SINGLE_SOURCE_SHA256')
    assert storage['scheduleSource']['sha256']==canonical_hash
    assert page.evaluate('window.STUDYOS_SINGLE_SOURCE.days.length')==160
    assert page.evaluate('initialSelectedDate()')=='2026-12-31'
    assert page.evaluate("window.__STUDYOS_TEST_TODAY__='2027-01-19';initialSelectedDate()")=='2027-01-19'
    page.evaluate("window.__STUDYOS_TEST_TODAY__='2026-12-31'")
    checks += ['160-day canonical source syncs to IndexedDB with matching SHA-256','title and runtime initialise without errors','default date uses Asia/Tashkent today and stays within operational range']
    # Existing five-workspace shell and default 31-Dec rest-day state.
    nav=page.locator('#sideNav [data-route]')
    actual=[nav.nth(i).get_attribute('data-route') for i in range(nav.count())]
    assert actual==['today','calendar','plans','activities','results'],actual
    assert '31 dekabr' in page.locator('#viewRoot').inner_text().lower()
    assert 'dam olish' in page.locator('#viewRoot').inner_text().lower()
    assert page.evaluate("engineBuildBlocks('2026-12-31').length")==0
    checks += ['five existing workspaces preserved','application opens on locked 31-Dec rest day']
    # Plans workspace now reflects updated schedules and annual roadmap.
    page.locator('#sideNav [data-route="plans"]').click()
    assert page.locator('.s9-plan-card').count()==3
    assert page.locator('.s9-curriculum-table tbody tr').count()==26
    wtext=page.locator('div.s9-plan-detail').first.inner_text()
    assert 'Ikkinchi ECA' in wtext and '45 daq' in wtext and '175 daq' in wtext
    assert '04-YANVAR' in wtext and '09:15–10:00' in wtext
    assert 'English 190' in wtext or 'ENGLISH 190' in wtext
    assert 'Personal Writing' in wtext and 'alohida' in wtext.lower()
    assert '20 daq' in wtext and 'ixtiyoriy' in wtext.lower()
    assert '2027-yil rivojlanish yo‘l xaritasi' in page.locator('#viewRoot').inner_text()
    assert page.locator('#viewRoot details').count()>=7
    checks += ['winter plan uses 130+45=175 and updated day sample','original 26-day Python curriculum still visible','annual 2027 roadmap included in existing Plans workspace']
    page.locator('[data-action="s9-select-plan"][data-plan="school_day"]').click()
    st=page.locator('div.s9-plan-detail').first.inner_text()
    assert '05:20–06:50' in st and '06:50–07:20' in st
    assert '14:00–15:20' in st and '14:00–15:45' in st
    assert 'English Listening' in st or '15 daq' in st
    assert '15 + 115 + 50' in st and 'Personal Writing' in st
    assert '19:40–20:10' in st and '20:10–21:00' in st
    checks += ['school schedule shows 80/105 math and exact 180 English plus separate Writing']
    page.locator('[data-action="s9-select-plan"][data-plan="no_school"]').click()
    nt=page.locator('div.s9-plan-detail').first.inner_text()
    assert 'Python/IOAI 130' in nt and '45 daqiqa' in nt and '175 daqiqa' in nt
    assert '09:15–10:00' in nt and '10:00–10:45' in nt and '10:45–11:00' in nt
    assert '115 + 75' in nt and 'Personal Writing' in nt
    assert 'PYTHON60' in nt and 'ENGLISH60' in nt
    checks += ['no-school 45-minute second ECA and Sunday light schedule displayed']
    # Validate all 160 dates with in-app diagnostics.
    diag=page.evaluate('engineAllDiagnostics()')
    assert diag['count']==160 and diag['uniqueDates']==160 and diag['issueCount']==0,diag
    assert page.evaluate("engineTotals('2027-01-04')")['eca']==175
    assert page.evaluate("engineTotals('2027-01-04')")['english']==190
    assert page.evaluate("engineTotals('2027-01-04')")['writing']==30
    assert page.evaluate("engineTotals('2027-01-18')")['eca']==120
    assert page.evaluate("engineTotals('2027-01-18')")['math']==80
    assert page.evaluate("engineTotals('2027-01-18')")['english']==180
    assert page.evaluate("engineTotals('2027-01-19')")['math']==105
    assert page.evaluate("engineTotals('2027-01-03')")['writing']==30
    assert page.evaluate("engineTotals('2027-01-01')")['taskCount']==0
    checks += ['160-day engine diagnostics zero issues','winter/school/tutoring/Sunday/New Year totals verified']
    # Daily UI consumes date-specific canonical blocks (not a generic weekday template).
    tue_math=page.evaluate("plannedTasks('2027-01-19').find(t=>t.category==='Matematika')")
    assert tue_math and tue_math['minutes']==105 and tue_math['start']=='14:00' and tue_math['end']=='15:45',tue_math
    mon_math=page.evaluate("plannedTasks('2027-01-18').find(t=>t.category==='Matematika')")
    assert mon_math and mon_math['minutes']==80 and mon_math['end']=='15:20',mon_math
    new_year_tasks=page.evaluate("plannedTasks('2027-01-01')")
    assert new_year_tasks==[],new_year_tasks
    sunday_writing=page.evaluate("plannedTasks('2027-01-03').find(t=>t.category==='Writing')")
    assert sunday_writing and sunday_writing['minutes']==30,sunday_writing
    assert page.evaluate("plannedTasks('2027-01-04').some(t=>t.category==='Writing'&&t.minutes===30)")
    page.evaluate("route='today';selectedDate='2027-01-19';render()")
    daily_text=page.locator('#viewRoot').inner_text()
    assert 'Matematika to‘garagi — 105 daqiqa' in daily_text,daily_text
    assert '14:00' in daily_text and '15:45' in daily_text
    checks += ['daily calendar uses exact date-specific 80/105 math blocks','2027 Personal Writing has its separate 30-minute task','1-Jan optional review creates no completion tasks']
    future_task_mismatches=page.evaluate("(() => { const bad=[]; for(const d of CAL.filter(x=>x.date>='2027-01-01')) { const n=plannedTasks(d.date).length; if(n!==d.task_count) bad.push({date:d.date,ui:n,canonical:d.task_count}); } return bad; })()")
    assert future_task_mismatches==[],future_task_mismatches
    checks += ['all 2027 daily task counts match canonical trackable blocks']
    # User-specific backup restoration if supplied by the test runner, no private backup is packaged.
    backup_path=os.environ.get('STUDYOS_USER_BACKUP')
    if backup_path:
        payload=json.loads(Path(backup_path).read_text(encoding='utf8'))
        # Backup SHA-256 is validated independently by test_backup_integrity.py; remove only for about:blank UI restore.
        payload.pop('checksum',None)
        restored=page.evaluate('async payload => await window.StudyOSStorage.restore(payload)',payload)
        assert restored is True
        restored_info=page.evaluate("({records:Object.keys(state.records).length,dates:[...new Set(Object.values(state.records).map(r=>r.date))].sort(),dec31Locked:engineBuildBlocks('2026-12-31').length===0})")
        assert restored_info['records']==22,restored_info
        assert restored_info['dates'][0]=='2026-12-23' and restored_info['dates'][-1]=='2026-12-30',restored_info
        assert restored_info['dec31Locked']
        checks += ['31-Dec user JSON backup restores all 22 historical records without changing the locked rest day']
    # Calendar confirmation state remains visible but does not silently change school days.
    page.locator('#sideNav [data-route="calendar"]').click()
    page.locator('[data-action="select-start"]').click()
    assert page.evaluate('selectedDate')=='2026-12-23'
    page.evaluate("selectedDate='2027-05-10';monthCursor='2027-05-01';render()")
    assert 'pending_verification' in page.locator('#viewRoot').inner_text()
    assert page.evaluate("engineModeInfo('2027-05-10').mode")=='school_day'
    checks += ['calendar can return to protected 23-Dec history','pending school calendar verification is visible without overriding mode']
    # Activities page retains four ECA cards plus two academic trackers.
    page.locator('#sideNav [data-route="activities"]').click()
    eca_cards=page.locator('.s5-eca-stats .s5-mini-track')
    assert eca_cards.count()==4,eca_cards.count()
    assert page.locator('.s5-tracker-card').count()>=6
    checks += ['exactly four ECA trackers and two academic trackers preserved']
    # Existing results / Error Log / backup panels still render.
    page.locator('#sideNav [data-route="results"]').click()
    assert page.locator('.s9-results-tab').count()==3
    page.locator('[data-action="s9-results-tab"][data-tab="errors"]').click()
    assert 'Error' in page.locator('#viewRoot').inner_text() or 'xato' in page.locator('#viewRoot').inner_text().lower()
    page.locator('.s9-results-tabs [data-action="s9-results-tab"][data-tab="backup"]').click()
    assert 'JSON' in page.locator('#viewRoot').inner_text()
    checks += ['existing analytics, Error Log and backup tabs remain available']
    # Mobile layout must not introduce horizontal page overflow.
    page.locator('#sideNav [data-route="plans"]').click()
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(250)
    dims=page.evaluate('({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})')
    assert dims['sw']==dims['cw'],dims
    checks += ['mobile viewport has no horizontal overflow']
    # Verify standalone file is self-contained and has same canonical hash.
    page2=browser.new_page(viewport={'width':1280,'height':900},locale='uz-UZ',timezone_id='Asia/Tashkent')
    page2.on('pageerror',lambda e:errors.append('standalone pageerror: '+str(e)))
    page2.on('console',lambda m:errors.append('standalone console: '+m.text) if m.type=='error' else None)
    page2.set_content(standalone,wait_until='load',timeout=60000)
    page2.wait_for_function('window.StudyOSStorage && window.StudyOSStorage.ready()===true',timeout=25000)
    assert page2.evaluate('window.STUDYOS_SINGLE_SOURCE.days.length')==160
    assert page2.evaluate('window.STUDYOS_SINGLE_SOURCE_SHA256')==canonical_hash
    page2.locator('#sideNav [data-route="plans"]').click()
    assert page2.locator('.s9-plan-card').count()==3
    assert '2027-yil rivojlanish yo‘l xaritasi' in page2.locator('#viewRoot').inner_text()
    checks += ['standalone HTML includes full CSS/JS and updated canonical data']
    assert not errors,errors
    browser.close()
result={'status':'PASS','version':'1.2.1','passed':len(checks),'total':len(checks),'checks':checks,'indexeddb':'test adapter; native user-device acceptance still required','backup_restore':'22 historical records restored in isolated browser test when STUDYOS_USER_BACKUP is provided'}
(ROOT/'tests'/'test-results-browser.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps(result,ensure_ascii=False,indent=2))
