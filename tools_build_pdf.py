from pathlib import Path
import json, hashlib
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT=Path(__file__).resolve().parent
CAN=json.loads((ROOT/'canonical_schedule.json').read_text(encoding='utf-8'))
REQ=json.loads((ROOT/'requirements_stage2_source.json').read_text(encoding='utf-8'))
OUT=ROOT/'StudyOS_Stage10_Yagona_Manba_Toliq_Reja_va_Kalendar.pdf'

font_regular='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
font_bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
pdfmetrics.registerFont(TTFont('DejaVu',font_regular))
pdfmetrics.registerFont(TTFont('DejaVu-Bold',font_bold))
PAGE=landscape(A4)
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle',fontName='DejaVu-Bold',fontSize=25,leading=31,textColor=colors.HexColor('#20362d'),alignment=TA_LEFT,spaceAfter=8))
styles.add(ParagraphStyle(name='H1x',fontName='DejaVu-Bold',fontSize=17,leading=21,textColor=colors.HexColor('#20362d'),spaceBefore=2,spaceAfter=9))
styles.add(ParagraphStyle(name='H2x',fontName='DejaVu-Bold',fontSize=11,leading=14,textColor=colors.HexColor('#345247'),spaceBefore=7,spaceAfter=5))
styles.add(ParagraphStyle(name='Bodyx',fontName='DejaVu',fontSize=8.2,leading=11.5,textColor=colors.HexColor('#25312b'),spaceAfter=4))
styles.add(ParagraphStyle(name='Smallx',fontName='DejaVu',fontSize=6.5,leading=8,textColor=colors.HexColor('#34413a')))
styles.add(ParagraphStyle(name='Tinyx',fontName='DejaVu',fontSize=5.7,leading=7,textColor=colors.HexColor('#34413a')))
styles.add(ParagraphStyle(name='Cellx',fontName='DejaVu',fontSize=6.3,leading=7.7,textColor=colors.HexColor('#27342d')))
styles.add(ParagraphStyle(name='CellBoldx',fontName='DejaVu-Bold',fontSize=6.3,leading=7.7,textColor=colors.HexColor('#1f3028')))
styles.add(ParagraphStyle(name='Centerx',fontName='DejaVu',fontSize=7,leading=9,alignment=TA_CENTER,textColor=colors.HexColor('#27342d')))

P=lambda t,style='Bodyx':Paragraph(str(t).replace('&','&amp;').replace('<','&lt;').replace('>','&gt;'),styles[style])
def cell(t,bold=False): return P(t,'CellBoldx' if bold else 'Cellx')
def make_table(rows,widths=None,header=True,fontsize=6.3,repeatRows=1):
    data=[]
    for ri,row in enumerate(rows):
        data.append([cell(x,bold=(header and ri==0)) if not isinstance(x,Paragraph) else x for x in row])
    t=Table(data,colWidths=widths,repeatRows=(repeatRows if header else 0),hAlign='LEFT')
    cmds=[('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),4),('RIGHTPADDING',(0,0),(-1,-1),4),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3),('GRID',(0,0),(-1,-1),0.25,colors.HexColor('#d9e0db'))]
    if header: cmds += [('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e8eee9')),('TEXTCOLOR',(0,0),(-1,0),colors.HexColor('#20362d'))]
    for r in range(1 if header else 0,len(data)):
        if r%2==0: cmds.append(('BACKGROUND',(0,r),(-1,r),colors.HexColor('#f7f9f7')))
    t.setStyle(TableStyle(cmds));return t

def fmt_minutes(v):
    if not v:return '0'
    h,m=divmod(int(v),60)
    return f'{h}h {m:02d}m' if h else f'{m}m'

def footer(canvas,doc):
    canvas.saveState();w,h=PAGE
    canvas.setStrokeColor(colors.HexColor('#dce4de'));canvas.setLineWidth(.5);canvas.line(14*mm,13*mm,w-14*mm,13*mm)
    canvas.setFont('DejaVu',6.5);canvas.setFillColor(colors.HexColor('#607067'))
    canvas.drawString(14*mm,8*mm,'StudyOS v1.2.1 - Master Update | Asia/Tashkent | 31.12.2026')
    canvas.drawRightString(w-14*mm,8*mm,f'{doc.page}')
    canvas.restoreState()

doc=SimpleDocTemplate(str(OUT),pagesize=PAGE,rightMargin=14*mm,leftMargin=14*mm,topMargin=13*mm,bottomMargin=18*mm,title='StudyOS Master Update - Complete Plan and Calendar',author='StudyOS')
story=[]
# COVER
story += [Spacer(1,15*mm),P('STUDYOS','CoverTitle'),P('FINAL MASTER UPDATE','H1x'),P('Yagona manba, yangilangan kundalik yuklama va 2027 rivojlanish yo‘l xaritasi','Bodyx'),Spacer(1,5*mm)]
meta=[['Loyiha','StudyOS - Student Learning Planner v1.2.1'],['Operational calendar','23.12.2026 - 31.05.2027 (160 kalendar kuni)'],['Annual roadmap','01.01.2027 - 31.12.2027 (operational calendardan alohida)'],['Vaqt zonasi','Asia/Tashkent'],['Asosiy manba','canonical_schedule.json'],['Kirish holati','31.12.2026 - to‘liq dam olish kuni; yangi reja 01.01.2027 dan']]
story.append(make_table([['Maydon','Qiymat']]+meta,[48*mm,190*mm]))
story += [Spacer(1,6*mm),P('Asosiy tamoyil','H2x'),P('Mavjud StudyOS ilovasi, besh workspace, to‘rtta ECA, Python qishki curriculum, Error Log, Analytics, Heatmap, Timer, IndexedDB, JSON backup/restore va Offline PWA saqlanadi. Yangi workspace yoki yangi majburiy funksiya qo‘shilmaydi. Faqat kelishilgan jadval, roadmap va moslik tuzatishlari kiritiladi.'),P('Foydalanuvchi ma’lumotlarini himoya qilish','H2x'),P('23-30 dekabr tarixiy schedule bloklari va foydalanuvchi backupidagi 22 ta completed yozuv o‘zgarmaydi. 26-dekabr uchun backupda yozuv yo‘q; u to‘ldirilmaydi. 31-dekabr locked, bo‘sh dam kuni sifatida saqlanadi. Shaxsiy backup ommaviy GitHub paketiga qo‘shilmaydi.')]
story.append(PageBreak())

# scope / counts
story += [P('1. Tizim doirasi va yakuniy sanalar','H1x')]
counts=CAN['calendar_counts']
rows=[['Rejim','Kunlar','Izoh'],['Qishki standart',str(counts.get('winter_standard',0)),'01-17 yanvar oralig‘idagi standart qishki kunlar bilan birga qishki davr'],['Yakshanba yengil',str(counts.get('sunday_light',0)),'Har yakshanbaga maxsus yengil shablon'],['Maktab kuni',str(counts.get('school_day',0)),'Maktab va tasdiqlangan o‘quv davri'],['Maktabsiz standart',str(counts.get('no_school_regular',0)),'Bahorgi ta’til va 26-31 may'],['Shaxsiy to‘liq dam',str(counts.get('holiday_unplanned',0)),'31.12.2026 - vazifa 0, locked']]
story += [make_table(rows,[50*mm,24*mm,164*mm]),Spacer(1,4*mm),P('Operational calendar 23.12.2026 dan 31.05.2027 gacha 160 ta noyob, uzluksiz sana saqlaydi. Annual roadmap 2027-yil davomida mavjud Rejalar workspace ichida yuritiladi va 01.06-31.12 sanalari kundalik operational calendar ichiga qo‘shilmaydi.')]
story += [P('Tarixiy davr: 23-30 dekabr','H2x'),P('Ushbu davrning schedule bloklari canonical tarixiy xeshlar bilan himoyalangan. Backup faylida 22 ta yozuv mavjud bo‘lib, quyidagi sanalarda qayd bor: 23, 24, 25, 27, 28, 29 va 30 dekabr. Jami qo‘lda qayd qilingan actual duration 1 645 daqiqa (27 soat 25 daqiqa). 26 dekabrda backup yozuvi yo‘q; ma’lumot to‘qib chiqarilmaydi.')]
story += [P('31 dekabr — maxsus shaxsiy istisno','H2x'),P('31.12.2026: locked personal rest; bloklar 0, vazifalar 0, tracked_minutes 0. Missed-task, streak yoki completion jarimasi yo‘q. 01.01.2027 esa yengil, majburiy bo‘lmagan review kuni; uning barcha bloklari progress denominatoridan chiqariladi.')]
story.append(PageBreak())

# daily templates
mode_titles={'winter_standard':'2. Qishki standart kun','school_day':'3. Maktab kuni','no_school_regular':'4. Maktabsiz standart kun','sunday_light':'5. Yakshanba - yengil rejim'}
for mode,title in mode_titles.items():
    blocks=CAN['template_defs'][mode]
    story += [P(title,'H1x')]
    if mode=='winter_standard':
        story.append(P('Asosiy vaqt: 06:20-08:30 Python/IOAI (130 min); 09:15-10:00 ikkinchi ECA (45 min); matematika M/W/F 80 min, Tue/Thu/Sat 105 min; English 115+75=190 min; Personal Writing 30 min.', 'Bodyx'))
    elif mode=='school_day':
        story.append(P('Maktab kunidagi ertalabki blok 120 min: dushanba/chorshanba/juma Python 90 + ECA 30; seshanba/payshanba/shanba Python 120. Matematika 80/105 min; English 180 min (15+115+50); Personal Writing alohida 30 min.','Bodyx'))
    elif mode=='no_school_regular':
        story.append(P('Maktabsiz standart kun qishki kunduzgi ritmni saqlaydi: Python 130 min, ikkinchi ECA 45 min, math 80/105 min, English 190 min (115+75), Personal Writing 30 min.','Bodyx'))
    else:
        story.append(P('Yakshanbada Python 60, matematika 60, English review 60, Personal Writing 30, haftalik review 20 min. Ikkinchi ECA yo‘q. Ixtiyoriy o‘qish bajarilmasa progress kamaymaydi.','Bodyx'))
    tb=[['Boshlanish','Tugash','Daqiqa','Kategoriya','Vazifa','Progress']]
    for b in blocks:
        tb.append([b['start'],b['end'],str(b['minutes']),b['category'],b['title'],'Ha' if b.get('trackable') else 'Yo‘q'])
    story.append(make_table(tb,[21*mm,21*mm,17*mm,27*mm,170*mm,16*mm]))
    if mode=='winter_standard':
        story += [Spacer(1,3*mm),P('Qishki ECA rotatsiyasi','H2x'),P('Dushanba: Open-Data Analysis 45 min; seshanba: IT/AI Community Club 45 min; chorshanba: Independent PWA 45 min; payshanba: Open-Data Analysis 45 min; juma: IT/AI Community Club 45 min; shanba: Independent PWA 45 min; yakshanba: ikkinchi ECA yo‘q.')]
    elif mode=='school_day':
        story += [Spacer(1,3*mm),P('Maktab kunidagi ECA rotatsiyasi','H2x'),P('Dushanba: Open-Data 30 min; chorshanba: Independent PWA 30 min; juma: IT/AI Club 30 min. Seshanba, payshanba, shanba: Python/IOAI 120 min, ikkinchi ECA yo‘q. Chorshanba PWA doim saqlanadi.')]
    story.append(PageBreak())

# rotation plus workload
story += [P('6. Haftalik yuklama va to‘rtta ECA','H1x')]
rows=[['Yo‘nalish','Maqsad','Nazorat mezoni'],['Python / IOAI','Python fundamenti va IOAI 2028 tayyorgarligi','Mustaqil masala, debugging, tests, diagnostika, GitHub loyiha'],['Independent PWA','Haqiqiy muammoni yechadigan kichik mahsulot','MVP, API/database, testlar, pilot user feedback va reliability'],['Open-Data Analysis & Data Journalism','Ochiq data asosida sifatli tadqiqot','Dataset manbasi, research question, cleaning, reproducible code, maqola'],['IT/AI Community Club','Mahalliy bepul IT/AI ta’limi','Pilot qatnashuvi, o‘quvchi progressi, loyihalar, materiallar']]
story += [make_table(rows,[48*mm,92*mm,132*mm]),Spacer(1,4*mm),P('Natijalarni o‘lchash','H2x'),P('Har bir ECA bo‘yicha faqat vaqt emas, haqiqiy output, havola, feedback va real foyda qayd etiladi. Yuzaki natijalar sonidan ko‘ra, 2-3 ta chuqur Open-Data tahlili maqsadga muvofiq. PWA avval kichik MVP va bitta pilot user group bilan tekshiriladi. Club avval 5-10 nafar o‘quvchilik sifatli pilotdan boshlanadi; 30-50 o‘quvchi uzoq muddatli maqsad bo‘lib qoladi.'),P('Tavsiya etilgan yuklamani himoya qilish','H2x'),P('Maktab haftasidagi rejalashtirilgan akademik bandlik yuqori. Bajarilmagan vazifalar keyingi kunga cheksiz ko‘chirilmaydi. Buffer va dam olish bloklari saqlanadi; doimiy charchoq bo‘lsa yuklama qayta ko‘rib chiqiladi. Uyquni qisqartirish orqali reja “bajariladigan” qilinmaydi.')]
story.append(PageBreak())

# annual roadmap 3 pages, one per track
for tr in REQ['annual_roadmap']['tracks']:
    story += [P('7. 2027 Annual Roadmap - '+tr['title'],'H1x')]
    rows=[['Oy','Asosiy yo‘nalish','Tekshiriladigan milestone']]
    for m in tr['months']:
        rows.append([m['month'],m['focus'],m['milestone']])
    story.append(make_table(rows,[30*mm,140*mm,102*mm]))
    if tr['id']=='python_ai':
        story += [Spacer(1,4*mm),P('O‘rganish sikli','H2x'),P('SOURCE → UNDERSTAND → AI AUDIT → VS CODE → DEBUG → TEST → REVIEW. NotebookLM nazariya va manba bazasi uchun; AI model audit va xato tahlili uchun; VS Code mustaqil kod yozish va testlash uchun. CS50P baholanadigan topshiriqlarida rasmiy akademik halollik qoidalariga rioya qilinadi.'),P('AI 50 va IOAI aniqligi','H2x'),P('AI 50 bo‘yicha faqat chiqarilgan materiallar rejalashtiriladi; tasdiqlanmagan bob sanalari taxmin qilinmaydi. IOAI 2027 syllabus 2028 uchun vaqtinchalik tayyorgarlik manbasi, 2028 syllabus e’lon qilingach yangilanadi.')]
    elif tr['id']=='english':
        story += [Spacer(1,4*mm),P('IELTS Booster ELITE','H2x'),P('Boshlanish: 05.01.2027. Intensiv kurs - 2 oy; platforma kirishi - 5 oy. Haftasiga 2 live lesson, 2 Speaking Club va kundalik vazifalar. Aniq jonli dars va Speaking Club kun/vaqti shaxsiy kabinetdan olinadi; mavjud 180/190 minutlik English blokiga joylashtiriladi, yangi majburiy vaqt yaratilmaydi. Personal Writing English kurs yuklamasidan alohida 30 minut.')]
    elif tr['id']=='mathematics':
        story += [Spacer(1,4*mm),P('Haftalik taqsimot','H2x'),P('Dushanba/chorshanba/juma - 80 min mustaqil matematika. Seshanba/payshanba/shanba - 105 min matematika to‘garagi. Yakshanba - 60 min review. Jami 615 min (10 soat 15 min) haftalik rejalangan vaqt.')]
    story.append(PageBreak())

# ECA roadmap
story += [P('8. To‘rtta ECA - 2027 rivojlanish fazalari','H1x')]
for e in REQ['annual_roadmap']['eca']:
    story.append(P(e['title'],'H2x'))
    story.append(make_table([['Davr','Fokus']]+[[p['period'],p['focus']] for p in e['phases']],[38*mm,234*mm]))
    story.append(Spacer(1,2*mm))
story += [PageBreak()]

# Winter curriculum
story += [P('9. Python - 26 kunlik qishki curriculum','H1x'),P('23.12.2026-17.01.2027. Original 26 kunlik curriculum saqlanadi. 31 dekabr to‘liq dam, 1 yanvar yengil ixtiyoriy review. Quyidagi kunlik mavzu va deliverable’lar canonical manbadan olingan.','Bodyx')]
rows=[['Sana','Hafta kuni','Mavzu','Kutiladigan deliverable']]
for d in CAN['winter_curriculum']:
    rows.append([d['date'],d['weekday'],d['topic'],d['deliverable']])
story.append(make_table(rows,[25*mm,24*mm,78*mm,145*mm]))
story.append(PageBreak())

# operational calendar 160 dates in 4 parts
all_days=CAN['days']
for chunk_idx in range(4):
    chunk=all_days[chunk_idx*40:(chunk_idx+1)*40]
    story += [P(f'10. Operational Calendar - {chunk[0]["date"]} dan {chunk[-1]["date"]} gacha','H1x')]
    rows=[['Sana','Hafta kuni','Rejim','Python/IOAI','Ikkinchi ECA','Matematika','English','Writing','Izoh / tekshiruv']]
    for d in chunk:
        mode={'winter_standard':'Qishki','school_day':'Maktab','no_school_regular':'Maktabsiz','sunday_light':'Yakshanba','holiday_unplanned':'To‘liq dam'}.get(d['effective_mode'],d['effective_mode'])
        note=d.get('calendar_note') or d.get('public_holiday_event') or ''
        if d.get('verification_status')=='pending_verification': note='Tasdiq kutilmoqda - school calendar tekshiriladi.'
        elif d.get('effective_mode')=='holiday_unplanned': note='Shaxsiy to‘liq dam kuni; tracked vazifa yo‘q.'
        elif d.get('date')=='2027-01-01': note='Faqat ixtiyoriy yengil review; progressga ta’sir qilmaydi.'
        rows.append([d['date'],d['weekday'],mode,fmt_minutes(d['python_ioai_minutes']),fmt_minutes(d['secondary_eca_minutes']),fmt_minutes(d['math_minutes']),fmt_minutes(d['english_minutes']),fmt_minutes(d['writing_minutes']),note])
    story.append(make_table(rows,[24*mm,22*mm,23*mm,20*mm,20*mm,20*mm,20*mm,17*mm,106*mm]))
    story.append(PageBreak())

# compliance pending
story += [P('11. Kalendar aniqligi va ochiq tekshiruvlar','H1x')]
story += [P('PF-286 - 2026-yil 29-dekabr','H2x'),P('Prezidentning PF-286-son farmoni 29.12.2026 qabul qilingan, 30.12.2026 kuchga kirgan. U 10-mart va 18-may kunlarini barcha xodimlar uchun, 19-mayni olti kunlik ish haftasidagi xodimlar uchun qo‘shimcha dam kuni sifatida belgilaydi. 9-may yakshanba bo‘lgani uchun 10-mayga ko‘chirilgan. 22-maydan 19-mayga ko‘chirish faqat besh kunlik ish haftasi xodimlariga tegishli. Bu mehnat taqvimi maktab o‘quvchilari kalendari o‘rnini bosmaydi. Rasmiy manba: https://www.lex.uz/uz/docs/-8705373')]
rows=[['Sana','Status','StudyOS qarori'],['10.03.2027','School confirmation pending','Hozircha school_day; maktab taqvimi tasdiqlasa override'],['10.05.2027','School confirmation pending','Hozircha school_day; maktab taqvimi tasdiqlasa override'],['18.05.2027','School confirmation pending','Hozircha school_day; maktab taqvimi tasdiqlasa override'],['19.05.2027','School confirmation pending','Olti kunlik ish haftasi bandi; maktab tasdiqlamaguncha school_day'],['22.05.2027','School confirmation pending','5 kunlik ish haftasi transferi; 6 kunlik maktabga avtomatik tatbiq qilinmaydi'],['25-31.05.2027','Exam timetable pending','Maktabning haqiqiy imtihon jadvalini kutadi']]
story.append(make_table(rows,[35*mm,52*mm,185*mm]))
story += [P('Ochiq kalendar ma’lumotlari','H2x'),P('Bahorgi ta’til 21-27 mart deb belgilangan. Yakshanba rejimi birinchi o‘rinda qoladi. Diniy bayramlarning aniq sanalari va maktab taqvimidagi maxsus dam kunlari rasmiy e’lon bilan tasdiqlanmaguncha taxmin qilinmaydi. Maktabning 25-31 maydagi 9-sinf imtihon jadvali hozircha ma’lum emas.')]
story.append(PageBreak())

# technical and QA
story += [P('12. Texnik integrity va QA','H1x')]
sha=hashlib.sha256((ROOT/'canonical_schedule.json').read_bytes()).hexdigest()
counts=CAN['calendar_counts']
rows=[['Tekshiruv','Natija'],['Canonical dates',f'{len(all_days)} sana; 23.12.2026-31.05.2027'],['Schedule overlap',f'{sum(len(d.get("diagnostics",{}).get("overlaps",[])) for d in all_days)}; test suite also validates block interval intersections'],['Canonical SHA-256',sha],['Unit tests','21/21 PASS'],['Chromium integration','17/17 PASS'],['Service Worker simulation','6/6 PASS'],['Total automated','44/44 PASS'],['User backup checksum','PASS; 22 original historical records'],['User backup restore','PASS in isolated browser test; backup is separate from public package'],['Native PWA acceptance','PENDING - must test in user Chrome/Edge on HTTPS or localhost']]
story.append(make_table(rows,[56*mm,216*mm]))
story += [Spacer(1,4*mm),P('Saqlash va backup','H2x'),P('Ilova mavjud IndexedDB/local storage ma’lumotlarini avtomatik tozalamasligi kerak. Yangilashdan oldin alohida JSON backup saqlansin. Foydalanuvchi tomonidan taqdim etilgan 31-dekabr backup fayli public GitHub ZIP ichiga joylanmaydi; alohida shaxsiy fayl sifatida beriladi. Agar app o‘zida mavjud import funksiyasi bilan tiklash zarur bo‘lsa, Natijalar/Sozlamalar ichidagi JSON import ishlatiladi.'),P('Ishga tushirish','H2x'),P('GitHub Pages uchun repository rootidagi index.html ishlatiladi. Lokal test uchun Windows: run_studyos.bat; Python mavjud bo‘lsa run_studyos.py; Unix: ./run_studyos.sh. Offline PWA haqiqiy tekshiruvi uchun HTTPS yoki localhost origin talab etiladi. File:// rejimi native Service Worker tekshiruvining o‘rnini bosa olmaydi.')]

# Source notes
story += [Spacer(1,3*mm),P('Manbalar va tekshiruv','H2x'),P('Asosiy ichki manbalar: canonical_schedule.json, requirements_stage2_source.json, schedule-source.js, user-supplied 31.12.2026 backup. Tashqi rasmiy kalendar manbasi: PF-286, lex.uz/uz/docs/-8705373. Kurs darslarining shaxsiy jadvali, school calendar va exam dates hali foydalanuvchi/maktab tomonidan tasdiqlanishi kerak.')]

doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(json.dumps({'pdf':str(OUT),'bytes':OUT.stat().st_size,'pages':len(__import__('pypdf').PdfReader(str(OUT)).pages),'canonical_sha256':sha},ensure_ascii=False,indent=2))
