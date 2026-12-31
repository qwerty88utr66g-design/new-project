import csv, hashlib, json, pathlib, re, datetime, unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
HISTORICAL_BLOCK_SHA256={
 '2026-12-23':'95dddb445c78d89d648440816ba9dc7eb66108bffb7e5359ab23ac9b81a411bc',
 '2026-12-24':'c99fe5eac280e936852cc96f875df9f21c5f209e1bc5f96f73285487d0d29214',
 '2026-12-25':'1506c00f3734229475c35e2e88c2f6c44ec0f683064b53dd1059283cc8d23950',
 '2026-12-26':'d1c5eb89e17a31ca1a14046dbddceaf36e747018dbb9efabc51a6b4869ff3096',
 '2026-12-27':'2086fbaa7e925dcb00c03247051c752b5f21f5cced43f32757324e7cd892ecc2',
 '2026-12-28':'54327c17a3a5aacaae510a507b7408d80007576f7b3921236ff7551f873bf379',
 '2026-12-29':'9732c8ecff6522711e39741310a2d98a25de3a6e4c12e63c48d6cfeb2fe711e0',
 '2026-12-30':'70bcafd0f3d6ff54fac7151d4a9c70aaf6a7f36fb7bfba0984f728e35c6fb643',
}
class SSOTTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s=json.loads((ROOT/'canonical_schedule.json').read_text(encoding='utf-8'))
        cls.days=cls.s['days']
        cls.by_date={d['date']:d for d in cls.days}
        cls.req=json.loads((ROOT/'requirements_stage2_source.json').read_text(encoding='utf-8'))
    def totals(self,d):
        blocks=d['blocks']
        by=lambda cat:sum(b['minutes'] for b in blocks if b['category']==cat and b['trackable'])
        return {'eca':by('ECA'),'math':by('Matematika'),'english':by('English'),'writing':by('Writing'),'review':by('Review'),
                'python':sum(b['minutes'] for b in blocks if b['category']=='ECA' and ('Python' in b['title'] or 'IOAI' in b['title']) and b['trackable']),
                'secondary':sum(b['minutes'] for b in blocks if b['category']=='ECA' and not ('Python' in b['title'] or 'IOAI' in b['title']) and b['trackable'])}
    def test_160_contiguous_unique_dates(self):
        self.assertEqual(len(self.days),160)
        self.assertEqual(len(self.by_date),160)
        start=datetime.date.fromisoformat(self.days[0]['date'])
        expected=[(start+datetime.timedelta(days=i)).isoformat() for i in range(160)]
        self.assertEqual([d['date'] for d in self.days],expected)
        self.assertEqual(self.s['date_range']['start'],'2026-12-23')
        self.assertEqual(self.s['date_range']['end'],'2027-05-31')
    def test_calendar_mode_counts_and_winter_arithmetic(self):
        self.assertEqual(self.s['calendar_counts'],{'winter_standard':20,'sunday_light':24,'holiday_unplanned':1,'school_day':103,'no_school_regular':12})
        winter=[d for d in self.days if '2026-12-23'<=d['date']<='2027-01-17']
        self.assertEqual(len(winter),26)
        self.assertEqual(sum(d['effective_mode']=='winter_standard' for d in winter),20)
        self.assertEqual(sum(d['effective_mode']=='sunday_light' for d in winter),5)
        self.assertEqual(sum(d['effective_mode']=='holiday_unplanned' for d in winter),1)
        self.assertEqual(self.s['transition_day']['date'],'2027-01-18')
    def test_historical_dec23_to_dec30_blocks_are_locked_by_hash(self):
        for date,expected in HISTORICAL_BLOCK_SHA256.items():
            payload=json.dumps(self.by_date[date]['blocks'],ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
            self.assertEqual(hashlib.sha256(payload).hexdigest(),expected,date)
    def test_dec31_is_a_locked_empty_rest_day(self):
        d=self.by_date['2026-12-31']
        self.assertEqual(d['effective_mode'],'holiday_unplanned')
        self.assertEqual(d['blocks'],[])
        self.assertEqual(d['task_count'],0)
        self.assertEqual(d['tracked_minutes'],0)
        self.assertTrue(d['locked_override'])
        self.assertIn('locked_personal_rest',d['calendar_flags'])
    def test_new_year_day_is_optional_untracked_review(self):
        d=self.by_date['2027-01-01']
        self.assertEqual(d['mode_source'],'winter_new_year_optional_review')
        self.assertEqual(d['task_count'],0)
        self.assertEqual(d['tracked_minutes'],0)
        self.assertFalse(any(b['trackable'] for b in d['blocks']))
        self.assertTrue(any('ixtiyoriy' in b['title'].lower() for b in d['blocks']))
    def test_no_school_eca_and_daytime_blocks(self):
        for d in self.days:
            if d['effective_mode'] in ('winter_standard','no_school_regular') and d['date']>='2027-01-01':
                t=self.totals(d)
                self.assertEqual((t['python'],t['secondary'],t['eca']),(130,45,175),d['date'])
                expected=[('09:15','10:00',45),('10:00','10:45',45),('10:45','11:00',15),('11:00','12:30',90)]
                actual=[(b['start'],b['end'],b['minutes']) for b in d['blocks'] if b['start'] in ('09:15','10:00','10:45','11:00')]
                self.assertEqual(actual,expected,d['date'])
    def test_no_school_math_and_english_separate_writing(self):
        for d in self.days:
            if d['effective_mode'] in ('winter_standard','no_school_regular') and d['date']>='2027-01-01':
                t=self.totals(d); tutoring=d['weekday'] in ('Seshanba','Payshanba','Shanba')
                self.assertEqual(t['math'],105 if tutoring else 80,d['date'])
                self.assertEqual((t['english'],t['writing']),(190,30),d['date'])
                english=[b for b in d['blocks'] if b['category']=='English' and b['trackable']]
                self.assertEqual(sum(b['minutes'] for b in english),190,d['date'])
                self.assertTrue(any(b['start']=='20:10' and b['end']=='21:25' and b['minutes']==75 for b in english),d['date'])
    def test_winter_eca_rotation_is_45_minutes(self):
        expected={'Dushanba':'Open-Data','Seshanba':'IT/AI Community Club','Chorshanba':'Independent PWA','Payshanba':'Open-Data','Juma':'IT/AI Community Club','Shanba':'Independent PWA'}
        for d in self.days:
            if d['effective_mode']=='winter_standard' and d['date']>='2027-01-01':
                sec=[b for b in d['blocks'] if b['category']=='ECA' and not ('Python' in b['title'] or 'IOAI' in b['title'])]
                self.assertEqual(len(sec),1,d['date'])
                self.assertEqual(sec[0]['minutes'],45,d['date'])
                self.assertIn(expected[d['weekday']],sec[0]['title'],d['date'])
    def test_school_eca_math_english_writing(self):
        for d in self.days:
            if d['effective_mode']=='school_day':
                t=self.totals(d); self.assertEqual(t['eca'],120,d['date'])
                tutoring=d['weekday'] in ('Seshanba','Payshanba','Shanba')
                self.assertEqual(t['math'],105 if tutoring else 80,d['date'])
                self.assertEqual((t['english'],t['writing']),(180,30),d['date'])
                self.assertEqual(sum(b['minutes'] for b in d['blocks'] if b['category']=='English' and b['trackable']),180,d['date'])
                self.assertEqual(sum(b['minutes'] for b in d['blocks'] if b['category']=='Writing' and b['trackable']),30,d['date'])
    def test_school_rotations_and_wednesday_pwa(self):
        expected={'Dushanba':'Open-Data','Chorshanba':'Independent PWA','Juma':'IT/AI Community Club'}
        for d in self.days:
            if d['effective_mode']=='school_day' and d['weekday'] in expected:
                other=[b for b in d['blocks'] if b['category']=='ECA' and not ('Python' in b['title'] or 'IOAI' in b['title'])]
                self.assertEqual(len(other),1,d['date'])
                self.assertEqual(other[0]['minutes'],30,d['date'])
                self.assertIn(expected[d['weekday']],other[0]['title'],d['date'])
            if d['effective_mode']=='school_day' and d['weekday'] in ('Seshanba','Payshanba','Shanba'):
                self.assertFalse(any('Independent PWA' in b['title'] for b in d['blocks']),d['date'])
    def test_school_english_timing_includes_listening_and_course(self):
        mon=self.by_date['2027-01-18']; tue=self.by_date['2027-01-19']
        self.assertTrue(any(b['start']=='15:45' and b['end']=='16:00' and b['title'].startswith('English Listening') for b in mon['blocks']))
        self.assertTrue(any(b['start']=='16:40' and b['end']=='16:55' and b['title'].startswith('English Listening') for b in tue['blocks']))
        for d in (mon,tue):
            self.assertTrue(any(b['start']=='17:05' and b['end']=='19:00' and b['minutes']==115 for b in d['blocks']))
            self.assertTrue(any(b['start']=='20:10' and b['end']=='21:00' and b['minutes']==50 for b in d['blocks']))
            self.assertTrue(any(b['start']=='19:40' and b['end']=='20:10' and b['category']=='Writing' and b['minutes']==30 for b in d['blocks']))
    def test_sunday_light_totals_and_optional_learning(self):
        d=self.by_date['2027-01-03']; t=self.totals(d)
        self.assertEqual((t['eca'],t['math'],t['english'],t['writing'],t['review']),(60,60,60,30,20))
        opt=next(b for b in d['blocks'] if b['start']=='16:00')
        self.assertFalse(opt['trackable'])
        self.assertFalse(any('Independent PWA' in b['title'] or 'Community Club' in b['title'] or 'Open-Data' in b['title'] for b in d['blocks']))
    def test_no_cpp_java_and_winter_curriculum_unchanged(self):
        self.assertFalse(self.s['python_scope']['cxx_required'])
        self.assertFalse(self.s['python_scope']['java_required'])
        self.assertEqual(len(self.s['winter_curriculum']),26)
        self.assertEqual(self.s['winter_curriculum'][0]['date'],'2026-12-23')
        self.assertEqual(self.s['winter_curriculum'][-1]['date'],'2027-01-17')
    def test_exactly_four_eca_tracks(self):
        self.assertEqual({x['id'] for x in self.req['annual_roadmap']['eca']},{'pwa','ioai','data','club'})
        self.assertEqual(len(self.req['annual_roadmap']['eca']),4)
        self.assertEqual(set(self.req['eca']['activities']),{
            'Independent Data-Driven Product Development','Python / IOAI Preparation',
            'Open-Data Analysis & Data Journalism','IT/AI Community Club'})
    def test_annual_roadmap_is_separate_and_complete(self):
        annual=self.req['annual_roadmap']
        self.assertEqual((annual['start'],annual['end']),('2027-01-01','2027-12-31'))
        self.assertTrue(annual['separate_from_operational_calendar'])
        self.assertEqual(len(annual['tracks']),3)
        for track in annual['tracks']: self.assertEqual(len(track['months']),12,track['id'])
        self.assertEqual(len(annual['eca']),4)
        self.assertNotIn('2027-06-01',self.by_date)
    def test_pf286_days_flag_school_confirmation_without_silent_mode_change(self):
        for date in ('2027-03-10','2027-05-10','2027-05-18','2027-05-19','2027-05-22'):
            d=self.by_date[date]
            self.assertEqual(d['effective_mode'],'school_day',date)
            self.assertEqual(d['verification_status'],'pending_verification',date)
            self.assertIn('school_calendar_confirmation_pending',d['calendar_flags'],date)
    def test_all_block_intervals_non_overlapping(self):
        for d in self.days:
            segments=[]
            for b in d['blocks']:
                a=int(b['start'][:2])*60+int(b['start'][3:]); z=int(b['end'][:2])*60+int(b['end'][3:])
                parts=[(a,z)] if z>a else [(a,1440),(0,z)]
                segments.extend((x,y,b['title']) for x,y in parts if y>x)
            segments.sort()
            for left,right in zip(segments,segments[1:]): self.assertGreaterEqual(right[0],left[1],d['date'])
    def test_single_source_hash_matches_manifest_and_js(self):
        manifest=json.loads((ROOT/'source_manifest.json').read_text(encoding='utf-8'))
        actual=hashlib.sha256((ROOT/'canonical_schedule.json').read_bytes()).hexdigest()
        self.assertEqual(actual,manifest['sha256'])
        js=(ROOT/'schedule-source.js').read_text(encoding='utf-8')
        self.assertIn(actual,js)
        self.assertIn(f"window.STUDYOS_SINGLE_SOURCE_SHA256 = '{actual}'",js)
        self.assertIn('window.STUDYOS_SINGLE_SOURCE',js)
    def test_csv_and_json_are_generated_from_canonical(self):
        sch=json.loads((ROOT/'schedule_160_days.json').read_text(encoding='utf-8'))
        cal=json.loads((ROOT/'calendar_160_days.json').read_text(encoding='utf-8'))
        actual=hashlib.sha256((ROOT/'canonical_schedule.json').read_bytes()).hexdigest()
        self.assertEqual(sch['source_sha256'],actual)
        self.assertEqual(cal['source_sha256'],actual)
        self.assertEqual([d['date'] for d in sch['days']],[d['date'] for d in self.days])
        with (ROOT/'schedule_160_days.csv').open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
        self.assertEqual(len(rows),160)
        self.assertEqual([(r['date'],int(r['eca_minutes']),int(r['python_ioai_minutes']),int(r['secondary_eca_minutes'])) for r in rows],[(d['date'],d['eca_minutes'],d['python_ioai_minutes'],d['secondary_eca_minutes']) for d in self.days])
    def test_existing_five_workspaces_and_four_eca_cards_remain(self):
        app=(ROOT/'index.html').read_text(encoding='utf8')
        routes=re.findall(r'<button class="nav-btn[^>]*data-route="([^"]+)"',app)
        self.assertTrue(routes)
        self.assertEqual(len(re.findall(r"\{ id: '(?:ioai|pwa|data|club)', title:",app)),4)
        stage9=(ROOT/'stage9.js').read_text(encoding='utf8')
        self.assertIn('s9AnnualRoadmap()',stage9)
        self.assertIn("01.01.2027",stage9)
        self.assertIn('Personal Writing',stage9)
    def test_app_entrypoint_defaults_to_tashkent_today_and_cache_version_rotates(self):
        app=(ROOT/'index.html').read_text(encoding='utf8')
        self.assertIn("function initialSelectedDate()",app)
        self.assertIn("let selectedDate=initialSelectedDate()",app)
        sw=(ROOT/'service-worker.js').read_text(encoding='utf8')
        self.assertIn("studyos-shell-v1.2.1-master-20261231",sw)
        self.assertNotIn('master-20261231-master-20261231',sw)
if __name__=='__main__': unittest.main(verbosity=2)
