"""Create broad regional overlays. Never distribute underlying incident or high-resolution data."""
from pathlib import Path
import json,sys
from shapely.geometry import shape, mapping
from shapely.ops import unary_union
root=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp')
areas={f['properties']['BRK_A3']:shape(f['geometry']) for f in json.load(open(root/'areas.json'))['features']}
world={c['id']:shape({'type':'MultiPolygon','coordinates':c['polys']}) for c in json.load(open('public/world.json'))}
out={}
def store(id,g,tolerance=.021):
 g=g.simplify(tolerance)
 if g.geom_type=='Polygon':polys=[g]
 else:polys=[p for p in g.geoms if p.geom_type=='Polygon' and p.area>.002]
 assert polys
 out[id]=[[[[round(x,3),round(y,3)] for x,y in ring.coords] for ring in [p.exterior,*p.interiors]] for p in polys]
for code in ['B06','B07','B08','B16','B20','B30','B35','B36','B37','B89']:store(code,areas[code])
ukraine=world['UKR'].union(areas['B89'])
area=unary_union([shape(f['geometry']) for f in json.load(open(root/'wo-ua.json'))['features']]).intersection(ukraine).difference(areas['B89'])
store('UA',area,.18)
print('Occupied fraction of country, approximate planar check',ukraine.intersection(area.union(areas['B89'])).area/ukraine.area)
Path('data/administration.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
