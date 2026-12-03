from pathlib import Path
import shutil
root=Path(__file__).parent
app=root/'WillHusnainMarzie-BushfireSpread'
page=(app/'src'/'page.html').read_text()
for marker,name,tag in [('STYLE','style.css','style'),('MODEL','model.js','script'),('APP','app.js','script')]:
    page=page.replace('<!-- '+marker+' -->',f'<{tag}>\n'+(app/'src'/name).read_text()+f'\n</{tag}>')
(app/'index.html').write_text(page)
(root/'dist').mkdir(exist_ok=True)
shutil.copy2(app/'index.html',root/'dist/index.html')
shutil.copy2(app/'index.html',root/'index.html')
print('Built standalone index.html, no external runtime dependencies.')
