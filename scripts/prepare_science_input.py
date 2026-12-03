"""Align a documented categorical input or continuous population raster to WHaM.
Categorical: nearest-neighbour, explicit 255 unknown; population must already be aligned.
No synthetic data or automatic vegetation-to-fuel inference.
"""
import argparse, hashlib, json
from pathlib import Path
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
ROOT=Path(__file__).resolve().parents[1]
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('input',type=Path);p.add_argument('output',type=Path)
    p.add_argument('--kind',required=True,choices=['fuel','observed','population'])
    p.add_argument('--source',required=True);p.add_argument('--vintage',required=True);p.add_argument('--licence',required=True)
    a=p.parse_args();g=json.loads((ROOT/'data/phase2-manifest.json').read_text())['domain']
    shape=(g['height'],g['width']);transform=from_origin(g['bounds'][0],g['bounds'][3],g['resolution'],g['resolution'])
    with rasterio.open(a.input) as s:
        if s.crs is None or s.nodata is None: p.error('Input must have CRS and explicit NoData')
        if a.kind=='population':
            if s.crs.to_epsg()!=g['wkid'] or s.transform!=transform or s.shape!=shape:p.error('Population must already be aligned as people per cell; no non-conservative resampling')
            arr=s.read(1,masked=True).astype('float32').filled(np.nan)
            if np.any(np.isinf(arr)) or np.any(arr[np.isfinite(arr)]<0):p.error('Invalid population values')
            raw=arr.astype('<f4').tobytes();units='people per cell'
        else:
            if s.dtypes[0]!='uint8':p.error('Categorical source must be uint8 with documented codes')
            arr=np.full(shape,255,dtype='uint8')
            reproject(rasterio.band(s,1),arr,src_transform=s.transform,src_crs=s.crs,src_nodata=s.nodata,dst_transform=transform,dst_crs=g['crs'],dst_nodata=255,resampling=Resampling.nearest)
            if a.kind=='observed' and not np.isin(arr,[0,1,255]).all():p.error('Observed raster must be 0 unburned, 1 burned, 255 unknown')
            if a.kind=='fuel' and not np.isin(arr,list(range(100))+[255]).all():p.error('Fuel codes must be 0, 1–99, or 255')
            raw=arr.tobytes();units='class code' if a.kind=='fuel' else 'binary observed extent'
    a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_bytes(raw)
    meta={'file':a.output.name,'sha256':hashlib.sha256(raw).hexdigest(),'grid':g,'units':units,'source':a.source,'vintage':a.vintage,'licence':a.licence}
    a.output.with_suffix(a.output.suffix+'.json').write_text(json.dumps(meta,indent=2))
    print(json.dumps(meta,indent=2))
if __name__=='__main__':main()
