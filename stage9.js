/* StudyOS Stage 9 — five clear student workspaces; full plan visibility. */
(function () {
  'use strict';
  const S9_BASE_RENDER = render;
  const S9_BASE_HANDLE = handleAction;
  const S9_START = '2026-12-23';
  const S9_END = '2027-05-31';
  const S9_SOURCE = window.STUDYOS_SINGLE_SOURCE;
  let s9PlanTab = 'winter_special';
  let s9ResultsTab = 'analytics';
  let s9TodayTasksExpanded = false;

  const s9Esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const s9PlanMeta = {
    winter_special: { number:'01', title:'Qishki maxsus reja', range:'23.12.2026 — 17.01.2027', days:'26 kun', color:'#173e31', desc:'23–30 dekabr tarixiy rejasi saqlanadi; 31 dekabr to‘liq dam. 1-yanvar ixtiyoriy review; 2–17 yanvar: ECA 175, matematika 80/105, English 190 + Personal Writing 30.' },
    school_day: { number:'02', title:'Maktab bor kunlari', range:'18.01.2027 — 25.05.2027', days:'Dushanba–shanba', color:'#2d50d7', desc:'05:00 uyg‘onish, 8 soat uyqu, ECA 120, matematika 80/105, English 180 va alohida Personal Writing 30 daqiqa.' },
    no_school: { number:'03', title:'Maktab yo‘q kunlari', range:'Yakshanba · ta’til · 26–31.05', days:'Vaziyatga qarab', color:'#b88b65', desc:'Python/IOAI 130 + ikkinchi ECA 45 = 175 daqiqa; matematika 80/105; English 190 va alohida Personal Writing 30. Yakshanba yengil.' }
  };
  const s9ModeName = mode => ({winter_standard:'Qishki maxsus kun',school_day:'Maktab bor kun',no_school_regular:'Maktab yo‘q kun',sunday_light:'Yengil kun',holiday_unplanned:'Rejasiz dam olish'}[mode] || mode);
  const s9ActiveMode = date => (typeof engineModeInfo === 'function' ? engineModeInfo(date).mode : modeInfo(date).mode);

  function s9Table(rows, extraClass='') {
    return `<div class="s9-table-wrap"><table class="s9-table ${extraClass}"><thead><tr><th>Vaqt / Sana</th><th>Mashg‘ulot</th><th>Davomiylik</th></tr></thead><tbody>${rows.map(row=>`<tr class="${row.rest?'s9-rest-row':''} ${row.python?'s9-python-row':''}"><td>${s9Esc(row.time)}</td><td>${s9Esc(row.title)}</td><td>${s9Esc(row.duration||'')}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function s9ScheduleRows(date) {
    return (typeof engineBuildBlocks==='function' ? engineBuildBlocks(date) : []).map(block => ({
      time:`${block.start}–${block.end}`, title:block.title, duration:durationLabel(block.minutes),
      rest:block.kind==='routine' && block.category==='Boshqa', python:/Python|IOAI/i.test(block.title)
    }));
  }
  function s9TemplateExample(templateId, preferredDate) {
    if (preferredDate && s9ActiveMode(preferredDate) === templateId) return preferredDate;
    const row = CAL.find(x => s9ActiveMode(x.date) === templateId);
    return row?.date || '';
  }
  function s9RotationTable(rotation, title) {
    const order=['Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba'];
    const rows=order.map(day=>{const value=rotation?.[day];const parts=Array.isArray(value)?value:(value?[value]:[]);const total=parts.reduce((n,p)=>n+Number(p.minutes||0),0);return `<tr><td>${day}</td><td>${parts.map(p=>s9Esc(p.title||p.name||'')).join(' + ')||'Python / IOAI'}</td><td>${total} daq</td></tr>`;}).join('');
    return `<div class="s9-plan-section"><div class="s9-plan-section-head"><h4>${s9Esc(title)}</h4><span>YAGONA HAFTALIK ROTATSIYA</span></div><div class="s9-table-wrap"><table class="s9-table"><thead><tr><th>Kun</th><th>Ikkinchi ECA / texnik blok</th><th>Jami vaqt</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }
  function s9PendingVerificationPanel(){
    const items=S9_SOURCE.pending_verification||[];
    return `<div class="s10-pending"><div class="s10-pending-head"><span class="s10-status">PENDING VERIFICATION</span><b>Rasmiy tasdiq kutilayotgan sanalar</b></div>${items.map(p=>`<div class="s10-pending-row"><div><b>${s9Esc(p.candidate_date||'Sana hali yo‘q')} · ${s9Esc(p.event)}</b><p>${s9Esc(p.note)}</p></div><span>${s9Esc(p.status)}</span></div>`).join('')}</div>`;
  }
  function s9WinterCurriculum() {
    const items = REQ.winter_curriculum || [];
    return `<div class="s9-plan-section"><div class="s9-plan-section-head"><h4>26 kunlik Python yo‘l xaritasi</h4><span>23-DEKABR — 17-YANVAR</span></div><div class="s9-table-wrap"><table class="s9-table s9-curriculum-table"><thead><tr><th>Sana</th><th>Kun</th><th>Mavzu / vazifa</th><th>Kutiladigan natija</th></tr></thead><tbody>${items.map(item=>{const row=calRow(item.date);const holiday=item.date==='2026-12-31';return `<tr class="${holiday?'s9-rest-row':''} ${item.date==='2026-12-23'?'s9-python-row':''}"><td><span class="s9-date-chip">${fmtDate(item.date)}</span></td><td>${row?.weekday||weekday(item.date)}</td><td><b>${s9Esc(item.topic)}</b></td><td>${s9Esc(item.deliverable)}</td></tr>`}).join('')}</tbody></table></div><p class="s9-plan-note"><strong>Kunlik Python yondashuvi:</strong> asosiy kunlarda 2 soatlik ECA bloki Python/IOAI uchun ajratiladi. Mavzu → tushunish → mustaqil kod → mashq → qisqa tekshiruv ketma-ketligi ishlatiladi. Yengil kunlarda yangi og‘ir mavzu berilmaydi.</p></div>`;
  }
  function s9PlanDetailWinter() {
    const example='2027-01-04',light='2027-01-03',newYear='2027-01-01';
    const standardRows=s9ScheduleRows(example),lightRows=s9ScheduleRows(light),newYearRows=s9ScheduleRows(newYear);
    return `<div class="s9-plan-detail"><div class="s9-plan-detail-head"><div><div class="eyebrow" style="color:#f1d25c">01 / WINTER SPECIAL · 26 DAYS</div><h3>Qishki maxsus reja</h3><p>23-dekabr 2026 dan 17-yanvar 2027 gacha. Python 26 kunlik original curriculum o‘zgarmaydi. 23–30 dekabr bajarilgan tarixiy bloklar saqlanadi; yangi yuklama 1-yanvardan qo‘llanadi.</p></div><div class="s9-plan-date-range">23.12.2026 → 17.01.2027<br>26 KALENDAR KUNI</div></div><div class="s9-plan-detail-body">
    <div class="s9-plan-meta-grid"><div class="s9-plan-meta"><span>Python / IOAI</span><b>130 daq</b></div><div class="s9-plan-meta"><span>Ikkinchi ECA</span><b>45 daq</b></div><div class="s9-plan-meta"><span>Jami ECA</span><b>175 daq</b></div><div class="s9-plan-meta"><span>Uyqu</span><b>8 soat 20 min</b></div></div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>Yangilangan standart qishki kun</h4><span>04-YANVAR · DUSHANBA · OPEN DATA 45 MIN</span></div>${s9Table(standardRows)}</div>
    ${s9RotationTable(REQ.eca.non_school_rotation,'Qishki / maktabsiz kunlar — 45 daqiqalik ikkinchi ECA')}
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>Yakshanba — maxsus yengil rejim</h4><span>PYTHON60 · MATH60 · ENGLISH60 · WRITING30</span></div>${s9Table(lightRows)}<p class="s9-plan-note">Yakshanba: Python 60, matematika 60, English review 60, Personal Writing 30, haftalik review 20 daqiqa. Ixtiyoriy o‘qish bajarilmasa progress kamaymaydi. Ikkinchi ECA majburiy emas.</p></div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>1-yanvar — ixtiyoriy yengil review</h4><span>0 MAJBURIY VAZIFA</span></div>${s9Table(newYearRows)}<p class="s9-plan-note">1-yanvardagi review bloklari ixtiyoriy. Yangi og‘ir mavzu yo‘q; bajarilmasa completion, streak yoki progress jarimasi yo‘q.</p></div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>English va Personal Writing — alohida hisob</h4><span>ENGLISH 190 + WRITING 30</span></div><div class="s9-table-wrap"><table class="s9-table"><thead><tr><th>Vaqt</th><th>Mashg‘ulot</th><th>Daqiqa</th></tr></thead><tbody><tr><td>17:05–19:00</td><td>English — asosiy blok</td><td>115</td></tr><tr><td>20:10–21:25</td><td>English kursi / mustaqil amaliyot</td><td>75</td></tr><tr><td><b>English jami</b></td><td>115 + 75</td><td><b>190</b></td></tr><tr><td>19:40–20:10</td><td>Personal Writing — English hisobidan alohida</td><td>30</td></tr></tbody></table></div><p class="s9-plan-note">Personal Writing English kursi va 190 daqiqalik English workload'iga qo‘shilmaydi.</p></div>
    ${s9WinterCurriculum()}
    <div class="s9-holiday" style="margin-top:18px"><div><strong>31-dekabr — to‘liq rejasiz dam olish kuni</strong><p>Majburiy Python, IOAI, matematika, English/Writing yoki ECA yo‘q. 0 vazifa; missed-task, streak yoki completion jarimasi yo‘q. Sana locked holatda qoladi.</p></div><div class="s9-holiday-number">31</div></div>
    <div class="s9-transition"><div><b>18-yanvar — maktab rejimiga o‘tish</b><p>Qishki 26 kunlik davr 17-yanvarda tugaydi. 18-yanvar 160 kunlik kalendar ichidagi maktab rejimining birinchi kunidir.</p></div><button class="btn btn-sm" data-action="s9-jump-date" data-date="2027-01-18">18-yanvarni ochish ↗</button></div></div></div>`;
  }
  function s9PlanDetailSchool() {
    const date='2027-01-18',rows=s9ScheduleRows(date),tutoringRows=s9ScheduleRows('2027-01-19');
    return `<div class="s9-plan-detail"><div class="s9-plan-detail-head" style="background:#202e55"><div><div class="eyebrow" style="color:#aebffb">02 / SCHOOL-DAY PLAN</div><h3>Maktab bor kunlari</h3><p>Dushanba–shanba bazaviy jadvali. 05:00 da uyg‘onish va 21:00 da uyqu — 8 soat. English 180 daqiqa; Personal Writing alohida 30 daqiqa.</p></div><div class="s9-plan-date-range">18.01.2027 → 25.05.2027<br>6 KUNLIK HAFTA</div></div><div class="s9-plan-detail-body">
    <div class="s9-plan-meta-grid"><div class="s9-plan-meta"><span>ECA — kunlik jami</span><b>120 daq</b></div><div class="s9-plan-meta"><span>Matematika</span><b>80 / 105 daq</b></div><div class="s9-plan-meta"><span>English</span><b>180 daq</b></div><div class="s9-plan-meta"><span>Personal Writing</span><b>30 daq alohida</b></div></div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>To‘liq maktab kuni — dushanba</h4><span>18-YANVAR · PYTHON90 + OPEN DATA30</span></div>${s9Table(rows)}</div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>Matematika kunlari</h4><span>3 KUN TO‘GARAK</span></div><div class="s9-table-wrap"><table class="s9-table"><thead><tr><th>Kun</th><th>Vaqt</th><th>Davomiylik</th><th>Izoh</th></tr></thead><tbody><tr><td>Dushanba / Chorshanba / Juma</td><td>14:00–15:20</td><td>80 min</td><td>Mustaqil matematika</td></tr><tr><td>Seshanba / Payshanba / Shanba</td><td>14:00–15:45</td><td>105 min</td><td>Matematika to‘garagi</td></tr></tbody></table></div><p class="s9-plan-note">Oddiy kunlarda 25 daqiqa review; to‘garak kunlarida 15 daqiqa review. To‘garak vaqti 105 daqiqa sifatida hisoblanadi.</p></div>
    ${s9RotationTable(REQ.eca.school_day_rotation,'Maktab kunlari — 120 daqiqalik Python / ikkinchi ECA rotatsiyasi')}
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>English va Personal Writing — aniq hisob</h4><span>ENGLISH 180 + WRITING 30</span></div><div class="s9-table-wrap"><table class="s9-table"><thead><tr><th>Vaqt</th><th>Mashg‘ulot</th><th>Daqiqa</th></tr></thead><tbody><tr><td>15:45–16:00 yoki 16:40–16:55</td><td>English Listening</td><td>15</td></tr><tr><td>17:05–19:00</td><td>English — asosiy blok</td><td>115</td></tr><tr><td>20:10–21:00</td><td>English kursi / homework</td><td>50</td></tr><tr><td><b>English jami</b></td><td>15 + 115 + 50</td><td><b>180</b></td></tr><tr><td>19:40–20:10</td><td>Personal Writing — alohida</td><td>30</td></tr></tbody></table></div><p class="s9-plan-note">Jonli IELTS Booster va Speaking Club vaqtlari foydalanuvchining tasdiqlangan kurs jadvalidan olinadi va shu 180 daqiqa ichiga joylashtiriladi; qo‘shimcha majburiy vaqt yaratilmaydi.</p></div>
    <p class="s9-plan-note">Yakshanba, tasdiqlangan maktab dam olish kunlari va bahorgi ta’til kunlarida maktab rejasi o‘rniga tegishli maktabsiz/yengil shablon ishlaydi. 2027-yil rasmiy ish taqvimi maktab dars jadvali deb avtomatik qabul qilinmaydi. 9-sinf yakuniy imtihonlari sanalari maktab e’loni bilan tasdiqlanadi.</p></div></div>`;
  }
  function s9PlanDetailNoSchool() {
    const date='2027-03-24',rows=s9ScheduleRows(date),sunday='2027-01-24',light=s9ScheduleRows(sunday);
    return `<div class="s9-plan-detail"><div class="s9-plan-detail-head" style="background:#4c3b2d"><div><div class="eyebrow" style="color:#f4d4b5">03 / NO-SCHOOL PLAN</div><h3>Maktab yo‘q kunlari</h3><p>Maktabsiz standart kunlarda Python/IOAI 130 daqiqa va ikkinchi ECA 45 daqiqa. Yakshanba uchun alohida yengil reja ishlaydi.</p></div><div class="s9-plan-date-range">TA’TIL · TASDIQLANGAN DAM · 26–31 MAY</div></div><div class="s9-plan-detail-body">
    <div class="s9-plan-meta-grid"><div class="s9-plan-meta"><span>Python / IOAI</span><b>130 daq</b></div><div class="s9-plan-meta"><span>Ikkinchi ECA</span><b>45 daq</b></div><div class="s9-plan-meta"><span>Jami ECA</span><b>175 daq</b></div><div class="s9-plan-meta"><span>Matematika</span><b>80 / 105 daq</b></div></div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>Standart maktabsiz kun</h4><span>24-MART · CHORSHANBA · PWA 45 MIN</span></div>${s9Table(rows)}</div>
    <div class="s9-plan-note"><b>Kunduzgi A3/A4 — yangilangan vaqtlar:</b> 09:15–10:00 ikkinchi ECA 45 min; 10:00–10:45 tanaffus 45 min; 10:45–11:00 tayyorgarlik 15 min; 11:00–12:30 futbol/sayr 90 min. ECA jami: Python/IOAI 130 + ikkinchi ECA 45 = <b>175 daqiqa</b>.</div>
    ${s9RotationTable(REQ.eca.non_school_rotation,'Maktabsiz / qishki standart kunlar — ikkinchi ECA 45 daqiqa')}
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>English va Personal Writing — alohida</h4><span>ENGLISH 190 + WRITING 30</span></div><div class="s9-table-wrap"><table class="s9-table"><thead><tr><th>Vaqt</th><th>Mashg‘ulot</th><th>Daqiqa</th></tr></thead><tbody><tr><td>17:05–19:00</td><td>English — asosiy blok</td><td>115</td></tr><tr><td>20:10–21:25</td><td>English kursi / mustaqil amaliyot</td><td>75</td></tr><tr><td><b>English jami</b></td><td>115 + 75</td><td><b>190</b></td></tr><tr><td>19:40–20:10</td><td>Personal Writing — alohida</td><td>30</td></tr></tbody></table></div><p class="s9-plan-note">Personal Writing English kursining 190 daqiqalik workload'iga qo‘shilmaydi.</p></div>
    <div class="s9-plan-section"><div class="s9-plan-section-head"><h4>Yakshanba — yengil rejim</h4><span>PYTHON60 · MATH60 · ENGLISH60 · WRITING30</span></div>${s9Table(light)}<p class="s9-plan-note">Majburiy: Python 60, matematika 60, English review 60, Personal Writing 30 va haftalik review 20 daqiqa. Ixtiyoriy o‘qish bajarilmasa progress kamaymaydi. Ikkinchi ECA yo‘q.</p></div>
    </div></div>`;
  }
  function s9AnnualRoadmap() {
    const annual=REQ.annual_roadmap||{};
    const monthNames={January:'Yanvar',February:'Fevral',March:'Mart',April:'Aprel',May:'May',June:'Iyun',July:'Iyul',August:'Avgust',September:'Sentabr',October:'Oktabr',November:'Noyabr',December:'Dekabr'};
    const academics=(annual.tracks||[]).map(track=>`<details class="s9-plan-section" style="margin:10px 0"><summary style="cursor:pointer;font-weight:760">${s9Esc(track.title)}</summary><div class="s9-table-wrap" style="margin-top:12px"><table class="s9-table"><thead><tr><th>Oy</th><th>Yo‘nalish / fokus</th><th>Milestone</th></tr></thead><tbody>${(track.months||[]).map(m=>`<tr><td><b>${monthNames[m.month]||s9Esc(m.month)}</b></td><td>${s9Esc(m.focus)}</td><td>${s9Esc(m.milestone)}</td></tr>`).join('')}</tbody></table></div></details>`).join('');
    const ecas=(annual.eca||[]).map(track=>`<details class="s9-plan-section" style="margin:10px 0"><summary style="cursor:pointer;font-weight:760">${s9Esc(track.title)}</summary><div class="s9-table-wrap" style="margin-top:12px"><table class="s9-table"><thead><tr><th>Davr</th><th>Rivojlanish fokusi</th></tr></thead><tbody>${(track.phases||[]).map(ph=>`<tr><td><b>${s9Esc(ph.period)}</b></td><td>${s9Esc(ph.focus)}</td></tr>`).join('')}</tbody></table></div></details>`).join('');
    return `<section class="s9-plan-detail" style="margin-top:22px"><div class="s9-plan-detail-head"><div><div class="eyebrow" style="color:#f1d25c">ANNUAL LEARNING ROADMAP · 2027</div><h3>2027-yil rivojlanish yo‘l xaritasi</h3><p>Yillik o‘quv yo‘li 160 kunlik operational calendardan alohida. Operational calendar 31-mayda tugaydi; iyun–dekabr kunlik jadvalga qo‘shilmaydi.</p></div><div class="s9-plan-date-range">01.01.2027 → 31.12.2027<br>ALOHIDA MILESTONE'LAR</div></div><div class="s9-plan-detail-body"><div class="s9-plan-section"><div class="s9-plan-section-head"><h4>Akademik rivojlanish</h4><span>3 TA YO‘NALISH · 12 OY</span></div>${academics}</div><div class="s9-plan-section"><div class="s9-plan-section-head"><h4>To‘rtta mavjud ECA — yillik rivojlanish</h4><span>4 TA TRACK · YANGI ECA YO‘Q</span></div>${ecas}</div><p class="s9-plan-note">Milestone'lar qat’iy kafolat emas: diagnostika, IELTS Booster shaxsiy jadvali, AI 50 materiallarining haqiqiy nashri va IOAI 2028 rasmiy syllabus/saralash e’lonlariga qarab moslashtiriladi. Tasdiqlanmagan sanalar taxmin qilinmaydi.</p></div></section>`;
  }
  function s9RenderPlans() {
    const meta=s9PlanMeta[s9PlanTab]||s9PlanMeta.winter_special;
    const cards=Object.entries(s9PlanMeta).map(([id,p])=>`<button type="button" class="s9-plan-card ${s9PlanTab===id?'active':''}" aria-pressed="${s9PlanTab===id}" data-action="s9-select-plan" data-plan="${id}"><span class="s9-plan-color" style="background:${p.color}"></span><div class="s9-plan-number">${p.number}</div><div class="eyebrow">${id==='winter_special'?'SPECIAL BLOCK':id==='school_day'?'SCHOOL DAYS':'NO-SCHOOL DAYS'}</div><h3>${p.title}</h3><div class="s9-plan-dates">${p.range}</div><p>${p.desc}</p><div class="s9-plan-facts"><span>${p.days}</span><span>8 soat uyqu</span></div></button>`).join('');
    const body=s9PlanTab==='winter_special'?s9PlanDetailWinter():s9PlanTab==='school_day'?s9PlanDetailSchool():s9PlanDetailNoSchool();
    return `${pageHead('03','Uchta aniq reja. Bitta tartib.','Bu sahifada barcha uchta rejang to‘liq ko‘rsatilgan: kunlik soatlar, ECA rotatsiyasi, matematika, English/Writing va qishki Python mavzulari. Jadval sanaga qarab Kalendar va Bugun bo‘limlarida qo‘llanadi.','<button class="btn" data-action="s9-jump-date" data-date="2026-12-31">31-dekabr holatini ochish ↗</button>')}<div class="s9-plan-grid">${cards}</div><div class="s9-content-intro"><div><div class="s9-eyebrow">TANLANGAN REJA / ${meta.number}</div><h2>${meta.title}</h2><p>${meta.desc}</p></div><span class="s9-pill-note">${meta.range}</span></div>${body}${s9AnnualRoadmap()}${s9PendingVerificationPanel()}`;
  }
  function s9CalendarOverrides(date, info) {
    const overrides = engineUserOverrides();
    const current = overrides[date] || null;
    const fixed = !!info.locked || date === '2026-12-31';
    const labels = {school_day:'Maktab bor kuni', no_school_regular:'Maktab yo‘q kuni', sunday_light:'Yengil kun', holiday_unplanned:'Rejasiz dam olish'};
    const options = Object.entries(labels).map(([value,label])=>`<option value="${value}" ${current?.mode===value?'selected':''}>${label}</option>`).join('');
    const list = Object.entries(overrides).sort((a,b)=>a[0].localeCompare(b[0])).map(([d,v])=>`<div class="s9-override-row"><div><b>${fmtDate(d)}</b><span>${s9Esc(labels[v.mode]||v.mode)} · ${s9Esc(v.reason||'Sabab kiritilmagan')}</span></div><button class="btn btn-sm" data-action="remove-date-override" data-date="${s9Esc(d)}">Olib tashlash</button></div>`).join('');
    const editor = fixed
      ? `<div class="s9-override-locked"><b>Bu sana qulflangan.</b><span>31-dekabr — shaxsiy rejasiz dam olish kuni. Uni qo‘lda o‘zgartirib bo‘lmaydi.</span></div>`
      : `<div class="s9-override-form"><label class="s9-override-field"><span>Tanlangan sana uchun rejim</span><select id="overrideTemplate"><option value="">Asl kalendar rejimini saqlash</option>${options}</select></label><label class="s9-override-field"><span>Sabab (kamida 5 belgi)</span><input id="overrideReason" type="text" maxlength="180" value="${s9Esc(current?.reason||'')}" placeholder="Masalan: maktabdagi yakuniy nazorat kuni"></label><div class="s9-override-actions"><button class="btn btn-dark btn-sm" data-action="save-date-override">Istisnoni saqlash</button><button class="btn btn-sm" data-action="reset-date-override" data-date="${s9Esc(date)}">Asl rejaga qaytarish</button></div></div>`;
    return `<details class="s9-calendar-controls"><summary><span><b>Kalendar sozlamalari</b><small>Faqat zarur bo‘lsa, tanlangan sananing rejimini o‘zgartirish</small></span><span class="s9-controls-count">${Object.keys(overrides).length} ta qo‘lda istisno</span></summary><div class="s9-calendar-controls-body">${editor}${list?`<div class="s9-override-list-title">Saqlangan sana istisnolari</div>${list}`:'<p class="s9-calendar-hint">Hozircha qo‘lda kiritilgan sana istisnosi yo‘q.</p>'}</div></details>`;
  }
  function s9RenderCalendar() {
    const legacy=s9LegacyHTML('calendar');
    const legacyTemplate=document.createElement('template');
    legacyTemplate.innerHTML=legacy;
    const base=legacyTemplate.innerHTML;
    const date=selectedDate;
    const info=engineModeInfo(date);
    const rows=s9ScheduleRows(date);
    const focus=engineDailyFocus(date);
    const isRest=info.mode==='holiday_unplanned';
    const pending=info.verificationStatus==='pending_verification'?`<div class="s10-pending-inline"><b>Rasmiy/maktab tasdig‘i kutilmoqda.</b><p>${s9Esc(info.note||'Ushbu sananing bazaviy rejimi tasdiq kelguncha o‘zgarmaydi.')}</p><span>HOLATI: pending_verification</span></div>`:''; const topInfo=isRest?`<div class="s9-holiday"><div><strong>31-dekabr — rejasiz dam olish kuni</strong><p>Majburiy mashg‘ulotlar belgilanmagan. Bu sana vazifalar va progress jarimasidan chiqarilgan.</p></div><div class="s9-holiday-number">31</div></div>`:`<div class="s9-calendar-hint"><b>${s9Esc(s9ModeName(info.mode))}.</b> ${s9Esc(info.phase||'')} ${info.note?`· ${s9Esc(info.note)}`:''}${focus?`<br><b>Kun fokusi:</b> ${s9Esc(focus.title)} — ${s9Esc(focus.deliverable)}`:''}</div>${pending}`;
    const agenda=rows.length?rows.map(row=>`<div class="s9-calendar-block"><div class="s9-calendar-time">${s9Esc(row.time)}</div><div><div class="s9-calendar-title">${s9Esc(row.title)}</div><div class="s9-calendar-kind">${s9Esc(taskCategory(row.title))}</div></div><div class="s9-calendar-duration">${s9Esc(row.duration)}</div></div>`).join(''):'<div class="s9-empty-plan">Bu sana uchun rejalashtirilgan vaqt bloklari yo‘q. Majburiy vazifalar qo‘shilmaydi.</div>';
    return `${base}<section class="s9-calendar-schedule"><div class="s9-calendar-schedule-head"><div><div class="eyebrow">TANLANGAN SANANING TO‘LIQ JADVALI</div><h3>${fmtDate(date)} · ${weekday(date)}</h3></div><button class="btn btn-dark btn-sm" data-action="open-selected-day">Tanlangan kun vazifalarini ochish ↗</button></div><div class="s9-calendar-schedule-body">${topInfo}${agenda}</div></section>${s9CalendarOverrides(date,info)}`;
  }
  function s9StripPageHead(html) {
    const t=document.createElement('template');t.innerHTML=html;
    t.content.querySelector('.page-head')?.remove();
    return t.innerHTML;
  }
  function s9LegacyHTML(targetRoute) {
    const previous=route;
    route=targetRoute;
    S9_BASE_RENDER();
    const html=document.getElementById('viewRoot').innerHTML;
    route=previous;
    return html;
  }
  function s9RenderActivities() {
    const eca=s9StripPageHead(s9LegacyHTML('eca'));
    const trackers=s9StripPageHead(s9LegacyHTML('trackers'));
    return `${pageHead('04','Faoliyatlar va o‘sish','To‘rtta ECA, matematika va English yagona joyda. Vazifalaring Bugun sahifasidagi reja bilan bog‘langan.','<button class="btn btn-dark" data-action="s5-add-task">＋ Faoliyat vazifasi</button>')}<section class="s9-activity-intro"><div><div class="eyebrow" style="color:#f1d25c">YOUR LEARNING SYSTEM</div><h2>Bilim → loyiha → ta’sir.</h2><p>Python/IOAI — asosiy texnik yo‘nalish. PWA, Open-Data va IT/AI Club esa real mahsulot, tahlil va yetakchilik natijalarini yaratadi.</p></div><div class="s9-activity-count">04 + 02</div></section><div class="s9-track-heading"><h3>To‘rtta extracurricular activity</h3><span>QUALITY OVER QUANTITY</span></div>${eca}<div class="s9-track-heading"><h3>Matematika va English hamda ECA tracking</h3><span>6 TA YO‘NALISH</span></div>${trackers}`;
  }
  function s9RenderResults() {
    const sub=s9ResultsTab;
    const heading=`${pageHead('05','Natijalar va nazorat','Rivojlanishni raqamlar bilan ko‘r, xatolarni qayta ishlash va ma’lumotlarni xavfsiz saqlash.','<button class="btn" data-action="s9-results-tab" data-tab="backup">Backup / Sozlamalar ↗</button>')}`;
    const tabs=`<div class="s9-results-tabs"><button class="s9-results-tab ${sub==='analytics'?'active':''}" aria-pressed="${sub==='analytics'}" data-action="s9-results-tab" data-tab="analytics">01 · Analitika</button><button class="s9-results-tab ${sub==='errors'?'active':''}" aria-pressed="${sub==='errors'}" data-action="s9-results-tab" data-tab="errors">02 · Error Log</button><button class="s9-results-tab ${sub==='backup'?'active':''}" aria-pressed="${sub==='backup'}" data-action="s9-results-tab" data-tab="backup">03 · Backup va sozlamalar</button></div>`;
    const routeTarget=sub==='errors'?'errors':sub==='backup'?'settings':'analytics';
    const body=s9StripPageHead(s9LegacyHTML(routeTarget));
    return `${heading}${tabs}<div class="s9-results-body">${body}</div>`;
  }
  function s9UpdateHeader() {
    const names={today:'Bugun',calendar:'Kalendar',plans:'Rejalar',activities:'Faoliyatlar',results:'Natijalar'};
    const crumb=document.getElementById('crumbCurrent');if(crumb)crumb.textContent=names[route]||'Bugun';
    const date=document.getElementById('topDate');if(date)date.textContent=`${fmtDate(selectedDate)} · ${weekday(selectedDate).toUpperCase()}`;
    document.querySelectorAll('[data-route]').forEach(button=>button.classList.toggle('active',button.dataset.route===route));
  }
  function s9Render() {
    const root=document.getElementById('viewRoot');
    if(!root)return;
    if(route==='plans') root.innerHTML=s9RenderPlans();
    else if(route==='calendar') root.innerHTML=s9RenderCalendar();
    else if(route==='activities') root.innerHTML=s9RenderActivities();
    else if(route==='results') root.innerHTML=s9RenderResults();
    else {
      // Bugun remains the one place for scheduled tasks, task scoring and focus sessions.
      S9_BASE_RENDER();
      if(route==='today' && s9TodayTasksExpanded){
        const taskView=s9StripPageHead(s9LegacyHTML('tasks'));
        root.innerHTML += `<section class="s9-inline-tasks"><div class="s9-track-heading"><h3>Barcha vazifalar</h3><button class="btn btn-sm" data-action="s9-hide-all-tasks">Yopish</button></div>${taskView}</section>`;
      }
    }
    s9UpdateHeader();
    if(typeof bindDynamic==='function')bindDynamic();
  }
  function s9Navigate(target) {
    let next=target;
    if(target==='eca'||target==='trackers')next='activities';
    if(target==='more')next='results';
    if(target==='analytics'){next='results';s9ResultsTab='analytics'}
    if(target==='errors'){next='results';s9ResultsTab='errors'}
    if(target==='settings'){next='results';s9ResultsTab='backup'}
    if(target==='tasks'){next='today';s9TodayTasksExpanded=true}
    if(!['today','calendar','plans','activities','results'].includes(next))next='today';
    route=next;s9Render();window.scrollTo({top:0,behavior:'smooth'});
  }
  function s9BuildNav() {
    const nav=`<button class="nav-btn ${route==='today'?'active':''}" data-route="today"><span class="nav-symbol">◫</span> Bugun</button><button class="nav-btn ${route==='calendar'?'active':''}" data-route="calendar"><span class="nav-symbol">▦</span> Kalendar <span class="nav-count">160</span></button><button class="nav-btn ${route==='plans'?'active':''}" data-route="plans"><span class="nav-symbol">☷</span> Rejalar <span class="nav-count">03</span></button><button class="nav-btn ${route==='activities'?'active':''}" data-route="activities"><span class="nav-symbol">◇</span> Faoliyatlar <span class="nav-count">06</span></button><button class="nav-btn ${route==='results'?'active':''}" data-route="results"><span class="nav-symbol">⌁</span> Natijalar</button>`;
    const side=document.getElementById('sideNav');if(side)side.innerHTML=nav;
    const mobile=document.getElementById('mobileNav');if(mobile)mobile.innerHTML=nav.replace(/class="nav-btn/g,'class="');
    if(mobile){mobile.querySelectorAll('button').forEach(b=>{b.className='';b.style.minHeight='48px';});}
    const bottom=document.querySelector('.sidebar-bottom');
    if(bottom){
      const oldSys=bottom.querySelector('.side-label');if(oldSys)oldSys.remove();
      const oldNav=bottom.querySelector('nav');if(oldNav)oldNav.remove();
      let note=bottom.querySelector('.s9-nav-foot');if(!note){note=document.createElement('div');note.className='s9-nav-foot';bottom.insertBefore(note,bottom.querySelector('.sidebar-date'));}
      note.innerHTML='5 asosiy bo‘lim · 3 ta reja · 4 ta ECA<br>Python / IOAI — asosiy fokus';
    }
  }
  function s9AddHeaderTool() {
    const actions=document.querySelector('.top-actions');if(!actions||actions.querySelector('[data-action="s9-open-settings"]'))return;
    const b=document.createElement('button');b.className='s9-top-tool';b.type='button';b.dataset.action='s9-open-settings';b.innerHTML='<span class="s9-gear">⚙</span><span>Sozlamalar</span>';
    const quick=document.getElementById('quickAddBtn');if(quick)actions.insertBefore(b,quick);else actions.appendChild(b);
    const chip=document.querySelector('.offline-chip');if(chip)chip.innerHTML='<i class="dot"></i> StudyOS · v1.2.1';
    const profile=document.querySelector('.profile-sub');if(profile)profile.textContent='Student workspace · v1.2.1';
  }
  navigate=s9Navigate;
  updateHeader=s9UpdateHeader;
  render=s9Render;
  handleAction=function(btn){
    const a=btn?.dataset?.action;
    if(a==='s9-select-plan'){s9PlanTab=btn.dataset.plan||'winter_special';render();return;}
    if(a==='s9-results-tab'){s9ResultsTab=btn.dataset.tab||'analytics';route='results';render();return;}
    if(a==='s9-open-settings'){s9ResultsTab='backup';route='results';render();return;}
    if(a==='s9-jump-date'){const d=btn.dataset.date;if(CAL.some(x=>x.date===d)){selectedDate=d;monthCursor=d.slice(0,7)+'-01';s9Navigate('calendar');}return;}
    if(a==='s9-hide-all-tasks'){s9TodayTasksExpanded=false;route='today';render();return;}
    if(a==='s5-open-tasks'){s9TodayTasksExpanded=true;route='today';render();return;}
    if(a==='s5-open-trackers'){s9Navigate('activities');return;}
    if(a==='save-date-override'){
      const value=document.getElementById('overrideTemplate')?.value||'';
      const reason=(document.getElementById('overrideReason')?.value||'').trim();
      if(selectedDate==='2026-12-31'||ENGINE_FIXED_OVERRIDES[selectedDate]){toast('31-dekabr — qulflangan dam olish kuni; o‘zgartirib bo‘lmaydi.');return;}
      if(!CAL.some(x=>x.date===selectedDate)){toast('Sana 23.12.2026–31.05.2027 oralig‘ida bo‘lishi kerak.');return;}
      if(!ENGINE_ALLOWED_OVERRIDES.has(value)){toast('Yangi rejimni tanlang.');return;}
      if(reason.length<5){toast('Sababni kamida 5 belgi bilan yozing.');return;}
      state.settings=state.settings||{};state.settings.dateOverrides=state.settings.dateOverrides||{};
      state.settings.dateOverrides[selectedDate]={mode:value,reason,updatedAt:new Date().toISOString()};
      saveState();s9Render();toast('Sana istisnosi saqlandi.');return;
    }
    if(a==='reset-date-override'||a==='remove-date-override'){
      const target=btn.dataset.date||selectedDate;
      if(target==='2026-12-31'||ENGINE_FIXED_OVERRIDES[target]){toast('31-dekabr istisnosini o‘zgartirib bo‘lmaydi.');return;}
      if(state.settings?.dateOverrides?.[target]){delete state.settings.dateOverrides[target];saveState();s9Render();toast('Sana asl kalendar rejimiga qaytarildi.');}
      else toast('Bu sana uchun qo‘lda istisno yo‘q.');
      return;
    }
    S9_BASE_HANDLE(btn);
  };
  // Ensure all legacy routes collapse into the five user-facing areas.
  document.querySelectorAll('[data-route="schedule"],[data-route="more"],[data-route="tasks"],[data-route="trackers"],[data-route="analytics"],[data-route="errors"],[data-route="settings"]').forEach(el=>el.remove());
  s9BuildNav();s9AddHeaderTool();s9UpdateHeader();s9Render();
  document.documentElement.dataset.studyosRelease='1.2.1';
  window.StudyOSNavigation={primarySections:['today','calendar','plans','activities','results'],planTabs:Object.keys(s9PlanMeta),currentRoute:()=>route};
})();
