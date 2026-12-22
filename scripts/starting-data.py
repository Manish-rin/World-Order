"""Build national force and conflict summaries. See README for cached inputs."""
from pathlib import Path
from bs4 import BeautifulSoup
import tarfile, json, csv, re, html, collections, sys
root=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp')
def save(name,values):
 Path('data/'+name+'.json').write_text(json.dumps(values,sort_keys=True,ensure_ascii=False,indent=1)+'\n')
countries={c['name']:c['id'] for c in json.load(open('src/countries.json')) if c['playable']}
aliases={'Cabo Verde':'CPV','Congo (Brazzaville)':'COG','The Dominican':'DOM','DRC':'COD','Timor-Leste':'TLS',"Côte d'Ivoire":'CIV','Burma':'MMR','Sao Tome and Principe':'STP','Turkey':'TUR','Holy See (Vatican City)':'VAT','West Bank':'PSX','Bahamas':'BHS','Gambia':'GMB','Czech Republic':'CZE','Republic of the Congo':'COG','Democratic Republic of the Congo':'COD'}
reference={**countries,**aliases}
reserves={}
for r in BeautifulSoup((root/'wo-mil.html').read_text(),'html.parser').select('table.wikitable tr')[2:]:
 cells=r.select('th,td')
 name=cells[0].get_text(' ',strip=True)
 i=reference[name]
 n=int(cells[2].get_text(strip=True).replace(',',''))
 if n:reserves[i]=n
profiles={}
with tarfile.open(root/'wo-factbook.tgz') as tar:
 for f in tar:
  if not f.name.endswith('.json') or f.name.count('/')!=2:continue
  d=json.load(tar.extractfile(f))
  name=html.unescape(d.get('Government',{}).get('Country name',{}).get('conventional short form',{}).get('text',''))
  path=f.name.split('/',1)[1]
  i={'africa/ct.json':'CAF','middle-east/ae.json':'ARE','australia-oceania/fm.json':'FSM'}.get(path,reference.get(name))
  if not i:continue
  t=d.get('Military and Security',{}).get('Military and security service personnel strengths',{}).get('text','')
  year=re.search(r'\b(202[0-6])\b',t)
  row={'archive':path,'year':int(year[1]) if year else None,'reserve':reserves.get(i)}
  # Select the latest reported spending series. Preserve the source year even for stale records.
  expenditures=d.get('Military and Security',{}).get('Military expenditures',{})
  for series in expenditures.values():
   if not isinstance(series,dict):continue
   estimate=re.match(r'([0-9.]+)% of GDP \((20\d\d)',series.get('text',''))
   if estimate and int(estimate[2])>row.get('spendingYear',0):
    row.update(spending=float(estimate[1]),spendingYear=int(estimate[2]))
  special={
   'PSX':(0,'No regular army. PA police and security services are separate.'),
   'SMR':(0,'No standing army. Guard and gendarmerie excluded.'),
   'VAT':(135,'Swiss Guard authorized establishment, ceremonial protection.'),
   'LBY':(32000,'Contested forces. National estimate, divided command.'),
   'SYR':(100000,'Reconstituted force. Size and integration uncertain.'),
   'SDN':(104300,'Earlier SAF estimate. Wartime strength uncertain.'),
   'YEM':(40000,'Divided command. Earlier national estimate.'),
   'CHE':(21300,'Standing contingent. Militia counted separately.'),
   'UKR':(925000,'Wartime range, may include mobilized personnel.'),
  }
  if i in special:
   row['active'],row['note']=special[i]
   if i in ('SYR','LBY'):row.update(year=2026,source='GFP')
   elif i in ('CHE','YEM','SDN'):row.update(year=2024,source='IISS')
   elif i=='VAT':row.update(year=None,source='Guard')
   elif i=='UKR':row['range']=[850000,1000000]
  elif i in 'AND CRI DMA FSM GRD ISL KIR LCA LIE MCO MHL MUS NRU PAN PLW SLB TUV VCT VUT WSM'.split():
   row.update(active=0,note='No regular military. Police and security services excluded.')
  else:
   assert t, i
   m=re.search(r'([0-9][0-9,.]*)(?:-([0-9][0-9,.]*))?( million)?',t)
   def number(x):return int(round(float(x.strip(',.').replace(',',''))*(1000000 if m[3] else 1)))
   a=number(m[1])
   if m[2]:
    b=number(m[2])
    if a<1000 and b>=1000:a*=1000
    row['range']=[a,b]
    a=(a+b)//2
   row['active']=a
   if re.search('up to|as many as',t[:m.start()]):row['note']='Upper bound, not an observed headcount.'
   if i=='AFG':row['note']='Self-reported defense ministry strength.'
  profiles[i]=row
assert set(profiles)==set(countries.values()),set(countries.values())-profiles.keys()
print('army profiles',len(profiles),'reserves',len(reserves),'non-standing', [k for k,r in profiles.items() if not r['active']])
print({i:r['active'] for i,r in profiles.items() if r['active'] and (r['active']<500 or not r['year'] or r['active']>800000)})
save('forces',profiles)
# Only retain national indicators of recent organized violence. Exclude unclassified actors,
# duplicated IDs, civilian-only violence and interstate dyads. Neither locations nor event records ship.
by_country=collections.defaultdict(collections.Counter)
seen=set()
for month in ['oct','nov']:
 for r in csv.DictReader((root/('wo-'+month+'.csv')).open()):
  if r['id'] in seen or r['type_of_violence']!='1' or r['date_start'][:7] not in ['2026-10','2026-11']:continue
  seen.add(r['id'])
  if not r['side_a'].startswith('Government of ') or 'Government of' in r['side_b']:continue
  gov=r['side_a'][14:]
  code={'Yemen (North Yemen)':'YEM','DR Congo (Zaire)':'COD','Myanmar (Burma)':'MMR','Russia (Soviet Union)':'RUS'}.get(gov,reference.get(gov))
  if not code:continue
  by_country[code][r['side_b']]+=int(r['best'])
crises={}
for i,dyads in by_country.items():
 total=sum(dyads.values())
 if total<10:continue
 crises[i]={'level':3 if total>=300 else 2 if total>=50 else 1,'actors':[a for a,n in dyads.most_common(3) if n>=5]}
print(crises)
save('conflicts',crises)
