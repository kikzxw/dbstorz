import sqlite3,json,zipfile,io,base64,os,xml.etree.ElementTree as ET
from pathlib import Path
out={}
for i in range(6):
 c=sqlite3.connect(':memory:')
 c.executescript(Path(f'source/modele-{i}-SQLite.sql').read_text())
 tables={name:[x[1] for x in c.execute('pragma table_info('+name+')')] for name, in c.execute("select name from sqlite_master where type='table'")}
 def add(ext,data):
  out[f'/base-{i}.'+ext]=base64.b64encode(data if isinstance(data,bytes) else data.encode()).decode()
 add('db',c.serialize())
 add('json',json.dumps({k:{'columns':v,'rows':[]} for k,v in tables.items()},indent=2))
 add('yaml',''.join(f'{k}:\n  columns: {json.dumps(v)}\n  rows: []\n' for k,v in tables.items()))
 add('xml','<database>'+''.join('<table name="'+k+'">'+''.join(f'<column name="{a}"/>' for a in v)+'<rows/></table>' for k,v in tables.items())+'</database>')
 for k,v in tables.items():
  for ext,sep in [('csv',','),('tsv','\t')]:add(k+'.'+ext,sep.join(v)+'\r\n')
 buf=io.BytesIO()
 ns='http://schemas.openxmlformats.org/'
 rel=ns+'officeDocument/2006/relationships'
 sheet=ns+'spreadsheetml/2006/main'
 start='<Relationships xmlns="'+ns+'package/2006/relationships">'
 with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('_rels/.rels',start+f'<Relationship Id="rId1" Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
  types='<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
  wb=f'<workbook xmlns="{sheet}" xmlns:r="{rel}"><sheets>'
  rs=start
  for j,(k,v) in enumerate(tables.items(),1):
   path=f'worksheets/sheet{j}.xml'
   wb+=f'<sheet name="{k}" sheetId="{j}" r:id="rId{j}"/>'
   rs+=f'<Relationship Id="rId{j}" Type="{rel}/worksheet" Target="{path}"/>'
   types+=f'<Override PartName="/xl/{path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
   z.writestr('xl/'+path,f'<worksheet xmlns="{sheet}"><sheetData><row r="1">'+''.join(f'<c r="{chr(65+n)}1" t="inlineStr"><is><t>{a}</t></is></c>' for n,a in enumerate(v))+'</row></sheetData></worksheet>')
  z.writestr('xl/workbook.xml',wb+'</sheets></workbook>')
  z.writestr('xl/_rels/workbook.xml.rels',rs+'</Relationships>')
  z.writestr('[Content_Types].xml',types+'</Types>')
 with zipfile.ZipFile(buf) as z:
  for n in z.namelist():ET.fromstring(z.read(n))
 add('xlsx',buf.getvalue())
print(len(out))
Path('templates.json').write_text(json.dumps(out))
