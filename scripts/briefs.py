"""Cache the public MEA directory and extract text for local scenario review."""
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import quote
from subprocess import run, DEVNULL
import json, time, re
root = Path('/tmp/india-briefs')
root.mkdir(exist_ok=True)
base='https://www.mea.gov.in/'
idx=json.load(urlopen(base+'FrontEnd/GetForeignRelationsList'))
(root/'index.json').write_text(json.dumps(idx))
for entry in sorted(idx,key=lambda f:f['CountryCode'] not in ('RU','US','PK','CN','FR','BT','AE','JP','CA')):
    code=entry['CountryCode']
    name=entry['DocName']
    if not re.fullmatch('[A-Za-z]{2}1?',code or '') or not name or not name.lower().endswith('.pdf'):continue
    target=root/(code+'.txt')
    if target.exists():continue
    try:
        data=urlopen(base+'Portal/ForeignRelation/'+quote(name), timeout=12).read()
        if data.startswith(b'%PDF'):
            run(['pdftotext','-layout','-',str(target)],input=data,stderr=DEVNULL,check=True)
        else:print('Unavailable',code)
    except Exception as err:print('Skipped',code,err)
    time.sleep(.55)
