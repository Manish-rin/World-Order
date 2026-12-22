"""Rebuild derived indicators. Pass cached source directory as the first argument (see README)."""
import csv, json, sys, pathlib, re, collections, html
root = pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp')
def load(name): return json.loads((root/name).read_text())
def save(name,d): pathlib.Path('data/'+name+'.json').write_text(json.dumps(d,separators=(',',':'),ensure_ascii=False)+'\n')
countries = [x for x in json.loads(pathlib.Path('src/countries.json').read_text()) if x['playable']]
ids = {c['id'] for c in countries}
codes = {x['iso'].upper():x['id'] for x in countries}
codes.update(EW='SWZ',KD='PRK',LS1='LSO')
briefs={}
groups=collections.defaultdict(list)
for item in load('india-briefs/index.json'):
    code=item['CountryCode']
    id=codes.get(code)
    if not id or not item.get('DocName'):continue
    f=root/'india-briefs'/f'{code}.txt'
    if not f.exists():continue
    doc=' '.join(f.read_text(errors='ignore').lower().split())
    if len(doc)<250:continue
    marker=0
    if re.search(r'strategic (?:and cooperative )?partner(?:ship|s?\b)',doc[:3600]): marker=3
    elif re.search(r'friendship|friendly|warm|close (?:relations|ties|bonds)|excellent relations|very good relations',doc[:2000]):marker=2
    elif re.search('cordial|cooperation|co-operation|cooperat|positive',doc[:2500]):marker=1
    briefs[id]=[item['DocName'],marker]
    groups[marker].append(id)
save('briefs',briefs)
for marker,values in groups.items():print(marker,len(values),' '.join(values))
print('no brief',sorted(ids-briefs.keys()))
# Only retain derived intensity bands, not values or source rows.
exports=collections.defaultdict(dict)
alias=dict(SSD='SDS',PSE='PSX',XKX='KOS')
for row in csv.DictReader((root/'pairs.csv').open()):
    a,b=[alias.get(row[k],row[k]) for k in ('COUNTRY','COUNTERPART_COUNTRY')]
    if row['TIME_PERIOD']=='2025' and a in ids and b in ids and a!=b and row['OBS_VALUE']:
        x=float(row['OBS_VALUE'])
        if x>0:exports[a][b]=x
assert len(exports)>140 and exports['IND']['USA']>80e9
bands={}
for a,d in sorted(exports.items()):
    total=sum(d.values())
    if len(d)<5:continue
    groups=['','','','']
    for b,val in sorted(d.items(),key=lambda t:-t[1]):
        groups[0 if val/total>=.1 else 1 if val/total>=.03 else 2 if val/total>=.005 else 3]+=b
    bands[a]=groups
save('markets',bands)
print('exporters',len(bands),'directed links',sum(len(d) for d in exports.values()))
# Normalize simple two-party agreement names. Plurilateral ties are handled separately.
names={c['name']:c['id'] for c in countries}
names.update({'Chinese Taipei':'TWN','Côte d\'Ivoire':'CIV','Viet Nam':'VNM','Brunei Darussalam':'BRN','Korea, Republic of':'KOR','Lao People\'s Democratic Republic':'LAO','Moldova, Republic of':'MDA','Russian Federation':'RUS','Kyrgyz Republic':'KGZ','Syrian Arab Republic':'SYR','Bolivia, Plurinational State of':'BOL','Venezuela, Bolivarian Republic of':'VEN'})
pacts=set()
for i in ['','2','3']:
    page=(root/('wto'+i+'.html')).read_text()
    for n in re.findall(r'RTAIDHyperLink_\d+" [^>]+>([^<]*)<',page):
        sides=[names.get(x.strip()) for x in html.unescape(n).split(' - ')]
        if len(sides)==2 and all(sides):pacts.add(''.join(sorted(sides)))
save('agreements',sorted(pacts))
print('direct trade agreements',len(pacts))
