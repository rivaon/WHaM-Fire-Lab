"""Rasterize dated observed perimeter and independently documented coverage.
Inputs: polygon GeoJSON files with an explicitly supplied EPSG CRS.
No coverage inference from the perimeter, bounding box or study domain.
"""
import argparse, hashlib, json
from pathlib import Path
import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import transform_geom
ROOT=Path(__file__).resolve().parents[1]
def polygons(path,crs,target):
    obj=json.loads(path.read_text())
    geoms=[f['geometry'] for f in obj['features']] if obj.get('type')=='FeatureCollection' else [obj['geometry']] if obj.get('type')=='Feature' else [obj]
    if not geoms or any(not g or g.get('type') not in ('Polygon','MultiPolygon') for g in geoms):raise ValueError('Expected polygon or multipolygon GeoJSON: '+str(path))
    return [transform_geom(crs,target,g) for g in geoms]
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('perimeter',type=Path);p.add_argument('coverage',type=Path);p.add_argument('output',type=Path)
    p.add_argument('--crs',required=True);p.add_argument('--source',required=True);p.add_argument('--coverage-source',required=True);p.add_argument('--vintage',required=True);p.add_argument('--licence',required=True);p.add_argument('--minute',required=True,type=float)
    a=p.parse_args()
    if not np.isfinite(a.minute) or a.minute<0:p.error('Minute must be nonnegative and finite')
    g=json.loads((ROOT/'data/phase2-manifest.json').read_text())['domain'];shape=(g['height'],g['width']);transform=from_origin(g['bounds'][0],g['bounds'][3],g['resolution'],g['resolution'])
    def burn(path):return rasterize(polygons(path,a.crs,g['crs']),out_shape=shape,transform=transform,fill=0,default_value=1,dtype='uint8',all_touched=False)
    coverage=burn(a.coverage);observed=burn(a.perimeter)
    if not coverage.any():p.error('Coverage does not intersect study area')
    if np.any((observed==1)&(coverage==0)):p.error('Observed extent lies outside documented coverage on target grid')
    out=np.where(coverage,observed,255).astype('uint8');raw=out.tobytes()
    a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_bytes(raw)
    digest=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
    meta={'file':a.output.name,'sha256':hashlib.sha256(raw).hexdigest(),'grid':g,'units':'binary observed extent','source':a.source,'coverageSource':a.coverage_source,'vintage':a.vintage,'licence':a.licence,'minute':a.minute,'perimeterSha256':digest(a.perimeter),'coverageSha256':digest(a.coverage),'sourceCRS':a.crs,'observedCells':int((out==1).sum()),'knownCells':int((out!=255).sum()),'method':'cell-centre rasterization; 255 outside documented coverage'}
    a.output.with_suffix(a.output.suffix+'.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta,indent=2))
if __name__=='__main__':main()
