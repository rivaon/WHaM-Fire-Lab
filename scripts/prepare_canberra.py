"""Prepare aligned real spatial inputs; no synthetic fallback."""
import argparse, datetime, hashlib, json, sys, time
from urllib.parse import urljoin
from pathlib import Path
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.warp import reproject
from rasterio.vrt import WarpedVRT
import requests
ROOT=Path(__file__).resolve().parents[1]
CAT=json.loads((ROOT/'data/phase2-manifest.json').read_text())
D=CAT['domain']; SHAPE=(D['height'],D['width']); TRANSFORM=from_origin(D['bounds'][0],D['bounds'][3],D['resolution'],D['resolution'])
CODES=[111,112,124,215,216,220,255]
def utc(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def align(source,categorical,documented_nodata=None):
    dtype,nodata=('uint8',255) if categorical else ('float32',np.nan)
    dest=np.full(SHAPE,nodata,dtype=dtype)
    with rasterio.open(source) as src:
        if src.crs is None: raise ValueError('Missing source CRS')
        if categorical and src.dtypes[0]!='uint8': raise ValueError('Expected DEA Level 3 uint8')
        if src.nodata is None and not categorical and documented_nodata is None: raise ValueError('DEM must have explicit NoData metadata; define it from source documentation before ingestion')
        # Read only the aligned study window from remote COGs. Respect source masks.
        with WarpedVRT(src,crs=D['crs'],transform=TRANSFORM,width=D['width'],height=D['height'],
                       dtype=dtype,src_nodata=src.nodata if src.nodata is not None else (255 if categorical else documented_nodata),
                       nodata=nodata,resampling=Resampling.nearest if categorical else Resampling.bilinear) as vrt:
            dest=vrt.read(1,masked=True).filled(nodata)
        meta={'source':str(source),'source_crs':src.crs.to_string(),'source_resolution':list(src.res),'source_bounds':list(src.bounds),'source_nodata':str(src.nodata if src.nodata is not None else documented_nodata),'accessed_utc':utc(),'resampling':'nearest' if categorical else 'bilinear'}
    if categorical and np.setdiff1d(np.unique(dest),CODES).size: raise ValueError('Unexpected DEA Level 3 classes')
    if not categorical: dest[~np.isfinite(dest)]=np.nan
    if not np.any(dest!=255 if categorical else np.isfinite(dest)): raise ValueError("No valid raster cells in study area; check source coverage")
    return dest,meta

def terrain(dem,spacing):
    dx=(dem[1:-1,2:]-dem[1:-1,:-2])/(2*spacing)
    dy=(dem[:-2,1:-1]-dem[2:,1:-1])/(2*spacing)
    valid=np.isfinite(dem[1:-1,1:-1])&np.isfinite(dx)&np.isfinite(dy)
    slope=np.full(dem.shape,np.nan,dtype='float32'); aspect=slope.copy()
    slope[1:-1,1:-1]=np.where(valid,np.degrees(np.arctan(np.hypot(dx,dy))),np.nan)
    aspect[1:-1,1:-1]=np.where(valid&(np.hypot(dx,dy)>0),(np.degrees(np.arctan2(-dx,-dy))+360)%360,np.nan)
    return slope,aspect

def write_layer(out,name,data,meta,layers):
    raw=data.astype('u1' if name=='landcover' else '<f4').tobytes(order='C')
    sha=hashlib.sha256(raw).hexdigest(); fn=name+'-'+sha[:16]+'.bin'
    (out/fn).write_bytes(raw)
    valid=data!=255 if name=='landcover' else np.isfinite(data)
    layers[name]={**meta,'file':fn,'sha256':sha,'valid_cells':int(valid.sum()),'total_cells':int(data.size),'dtype':'uint8' if name=='landcover' else 'float32 little-endian'}

class ArcError(RuntimeError):
    def __init__(self, status, message):
        self.status = status
        super().__init__(f"ArcGIS {status}: {message}")

def arc(session, url, params, post=False):
    # Geometry queries are read-only even when encoded as POST.
    # Keep object ID lists out of the URL to avoid proxy/server length limits.
    for attempt in range(3):
        try:
            r = (session.post(url, data=params, timeout=90) if post
                 else session.get(url, params=params, timeout=90))
            if not r.ok:
                raise ArcError(r.status_code, r.reason)
            j = r.json()
            if 'error' in j:
                e = j['error']
                raise ArcError(e.get('code', 400), e.get('message', 'Query failed'))
            return j
        except (requests.Timeout, requests.ConnectionError, ArcError) as e:
            transient = not isinstance(e, ArcError) or e.status in (408, 429, 500, 502, 503, 504)
            if not transient or attempt == 2:
                raise
            time.sleep(2 ** attempt)

def feature_batch(session, q, chunk, oid, fields):
    params = {'f':'json','objectIds':','.join(map(str,chunk)),
              'outFields':','.join(filter(None,[oid,fields])),
              'outSR':D['wkid'],'returnGeometry':'true','returnTrueCurves':'false'}
    def split():
        mid = len(chunk)//2
        return (feature_batch(session,q,chunk[:mid],oid,fields) +
                feature_batch(session,q,chunk[mid:],oid,fields))
    try:
        try:
            j = arc(session,q,params,post=True)
        except ArcError as e:
            # Some proxies reject POST; small GET requests remain compatible.
            if e.status not in (400, 403, 404, 405, 413, 414, 415, 501):
                raise
            if len(chunk)>50:
                return split()
            j = arc(session,q,params)
    except ArcError as e:
        if len(chunk)>1 and e.status in (400, 404, 413, 414, 500, 502, 504):
            return split()
        raise
    rows = j.get('features')
    if j.get('exceededTransferLimit') or not isinstance(rows,list) or len(rows)!=len(chunk):
        if len(chunk)>1:
            return split()
        raise ValueError('Incomplete vector query for ID '+str(chunk[0]))
    sr = j.get('spatialReference',{})
    if D['wkid'] not in (sr.get('wkid'),sr.get('latestWkid')):
        raise ValueError('Unexpected output CRS')
    if {f['attributes'][oid] for f in rows}!=set(chunk):
        raise ValueError('Unexpected or duplicate feature IDs')
    return rows

def existing_layers(out):
    path=out/'manifest.json'
    if not path.exists(): return {}
    old=json.loads(path.read_text())
    if any(old['domain'][k]!=D[k] for k in ('wkid','bounds','width','height','resolution')):
        raise ValueError('Existing manifest grid mismatch; use a new output directory')
    return old['layers'].copy()

def dea_url(year):
    product='ga_ls_landcover_class_cyear_3'
    period=f'{year}--P1Y'
    return f'https://data.dea.ga.gov.au/derivative/{product}/2-0-0/continental_mosaics/{period}/{product}_mosaic_{period}_level3.tif'

def acquire_terrain():
    """Discover numeric GA DEM assets via DEA STAC; align all intersecting tiles.
    No rendered map imagery or made-up elevations.
    """
    endpoint='https://explorer.dea.ga.gov.au/stac/search'
    corners=D['corners_lonlat']
    bbox=[min(p[0] for p in corners)-0.01,min(p[1] for p in corners)-0.01,
          max(p[0] for p in corners)+0.01,max(p[1] for p in corners)+0.01]
    params={'collections':'ga_srtm_dem1sv1_0','bbox':','.join(map(str,bbox)),'limit':100}
    items=[]; seen=set(); url=endpoint
    with requests.Session() as session:
        while url:
            response=session.get(url,params=params,timeout=90);response.raise_for_status()
            if response.url in seen: raise ValueError('STAC pagination loop')
            seen.add(response.url); page=response.json()
            if not isinstance(page.get('features'),list): raise ValueError('Invalid STAC response')
            items.extend(page['features'])
            nxt=next((l for l in page.get('links',[]) if l.get('rel')=='next'),None)
            if nxt and nxt.get('method','GET').upper()!='GET': raise ValueError('Unsupported STAC pagination method')
            url=urljoin(response.url,nxt['href']) if nxt else None;params=None
    assets={}
    for item in items:
        href=item.get('assets',{}).get('dem',{}).get('href')
        if href:
            href=href.replace('s3://dea-public-data/','https://data.dea.ga.gov.au/')
            if not href.startswith('https://'): raise ValueError('Unsupported DEM asset URI: '+href)
            assets[href]=item.get('id')
    if not assets: raise ValueError('DEA STAC returned no numeric dem assets for this domain')
    merged=np.full(SHAPE,np.nan,dtype='float32'); sources=[]
    for href,item_id in sorted(assets.items()):
        print('Aligning GA DEM',item_id,flush=True)
        try:
            tile,meta=align(href,False,documented_nodata=float(np.finfo(np.float32).min))
        except ValueError as e:
            if str(e).startswith('No valid raster cells'): continue
            raise
        fill=np.isfinite(tile)&~np.isfinite(merged);merged[fill]=tile[fill]
        sources.append({**meta,'item_id':item_id,'filled_cells':int(fill.sum())})
    if not np.isfinite(merged).any(): raise ValueError('No valid DEM coverage')
    if not np.isfinite(merged).all(): print('Warning: partial DEM coverage; unknown cells retained',file=sys.stderr)
    return merged,{'publisher':'Geoscience Australia','url':'https://knowledge.dea.ga.gov.au/data/external-data/ga-srtm-1-second-dem/','version':'SRTM 1 second DEM v1.0 (dem band)','licence':'CC BY 4.0','vertical_datum':'EGM96 (GA product documentation)','units':'m','source_items':sources,'accessed_utc':utc(),'method':'STAC discovery; align numeric tiles to grid; first valid pixel in sorted URL order','limitations':'SRTM acquired February 2000; tile-edge interpolation and terrain uncertainty remain'}

def acquire(out,wanted):
    with requests.Session() as session:
        for s in CAT['vectors']:
            if s['id'] not in wanted: continue
            url=CAT['vector_base']+s['service']; m=arc(session,url,{'f':'json'}); q=url+'/query'
            oid=m.get('objectIdField') or m.get('objectIdFieldName') or next(f['name'] for f in m['fields'] if f['type']=='esriFieldTypeOID')
            ids=arc(session,q,{'f':'json','where':'1=1','geometry':','.join(map(str,D['bounds'])),'geometryType':'esriGeometryEnvelope','inSR':D['wkid'],'spatialRel':'esriSpatialRelIntersects','returnIdsOnly':'true'})['objectIds']
            if ids is None: ids=[]
            if not isinstance(ids,list) or len(set(ids))!=len(ids):
                raise ValueError('Invalid or duplicate feature ID list for '+s['id'])
            result=[]; batch=max(1,min(200,m.get('maxRecordCount') or 200))
            print(s['id'],len(ids),'features requested; downloading in POST batches',flush=True)
            for i in range(0,len(ids),batch):
                chunk=ids[i:i+batch]
                result.extend(feature_batch(session,q,chunk,oid,s['fields']))
                print(s['id'],len(result),'/',len(ids),flush=True)
            payload={'wkid':D['wkid'],'bounds':D['bounds'],'source':{**CAT['vector_common'],**s,'url':url},'accessed_utc':utc(),'features':result}
            dest=out/(s['id']+'.json'); tmp=dest.with_suffix('.tmp'); tmp.write_text(json.dumps(payload,separators=(',',':'))); tmp.replace(dest)
            print(s['id'],len(result),'features')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--landcover',help='Local or remote DEA Level 3 GeoTIFF')
    p.add_argument('--dea',type=int,metavar='YEAR',help='Stream DEA Level 3 continental COG for year')
    p.add_argument('--landcover-year',type=int,default=2024)
    p.add_argument('--terrain',action='store_true',help='Acquire GA SRTM numeric DEM via DEA STAC; derive slope and aspect')
    p.add_argument('--dem',help='Local or remote numeric DEM GeoTIFF in metres')
    p.add_argument('--dem-metadata',type=Path)
    p.add_argument('--vectors',nargs='*',choices=[s['id'] for s in CAT['vectors']],default=[])
    p.add_argument('--output',type=Path,default=ROOT/'geospatial/assets'); a=p.parse_args()
    if a.dea is not None:
        if a.landcover: p.error('Use either --dea or --landcover')
        if not 1988<=a.dea<=2025: p.error('Choose a documented DEA year, 1988–2025')
        a.landcover=dea_url(a.dea);a.landcover_year=a.dea
    if a.terrain and a.dem: p.error('Use either --terrain or --dem')
    if not(a.landcover or a.dem or a.terrain or a.vectors): p.error('Specify input raster(s) or --vectors')
    if a.dem and not a.dem_metadata: p.error('--dem-metadata required')
    out=a.output;out.mkdir(parents=True,exist_ok=True);layers=existing_layers(out);changed=False
    if a.vectors: acquire(out,a.vectors)
    if a.landcover:
        changed=True
        lc,meta=align(a.landcover,True);write_layer(out,'landcover',lc,{**CAT['rasters']['landcover'],**meta,'year':a.landcover_year},layers)
    if a.terrain:
        changed=True
        dem,meta=acquire_terrain();write_layer(out,'dem',dem,meta,layers)
        for name,data in zip(['slope','aspect'],terrain(dem,D['resolution'])):write_layer(out,name,data,{'derived_from':'dem','units':'degrees','method':'central differences; edges unknown'},layers)
    if a.dem:
        changed=True
        sm=json.loads(a.dem_metadata.read_text())
        for k in ['publisher','url','version','licence','vertical_datum','units']:
            if not sm.get(k):p.error('DEM metadata missing '+k)
        if sm['units']!='m':p.error('DEM units must be m')
        dem,meta=align(a.dem,False);write_layer(out,'dem',dem,{**sm,**meta},layers)
        for name,data in zip(['slope','aspect'],terrain(dem,D['resolution'])):write_layer(out,name,data,{'derived_from':'dem','units':'degrees','method':'central differences; edges unknown'},layers)
    if changed:
        tmp=out/'manifest.tmp';tmp.write_text(json.dumps({'schema':1,'domain':D,'created_utc':utc(),'layers':layers},indent=2));tmp.replace(out/'manifest.json')
    print('Prepared',out)
if __name__=='__main__':main()
