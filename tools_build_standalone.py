from pathlib import Path
ROOT=Path(__file__).resolve().parent
html=(ROOT/'index.html').read_text(encoding='utf-8')
for css_name in ['stage9.css','analytics-error.css','reliability.css']:
    css=(ROOT/css_name).read_text(encoding='utf-8')
    for rel in (f'./{css_name}',css_name):
        html=html.replace(f'<link rel="stylesheet" href="{rel}">',f'<style>\n/* Inlined from {css_name} */\n{css}\n</style>')
for js_name in ['schedule-source.js','analytics-error.js','reliability.js','stage9.js']:
    js=(ROOT/js_name).read_text(encoding='utf-8')
    for rel in (f'./{js_name}',js_name):
        html=html.replace(f'<script src="{rel}"></script>',f'<script>\n/* Inlined from {js_name} */\n{js}\n</script>')
html=html.replace('<link rel="manifest" href="./manifest.webmanifest">','')
html=html.replace('<link rel="apple-touch-icon" href="./assets/icon-192.png">','')
html=html.replace('<meta name="apple-mobile-web-app-capable" content="yes">','')
html=html.replace('<meta name="apple-mobile-web-app-title" content="StudyOS">','')
if '<script src="' in html or '<link rel="stylesheet" href="' in html:
    raise SystemExit('Standalone still contains external JS or CSS references')
(ROOT/'StudyOS_Stage10_Student_Planner_v1.2.1.html').write_text(html,encoding='utf-8')
print('Standalone HTML generated:',len(html),'characters')
