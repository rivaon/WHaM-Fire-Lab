import importlib.util
from pathlib import Path
import numpy as np
import rasterio
spec=importlib.util.spec_from_file_location('prepare',Path(__file__).resolve().parents[1]/'scripts/prepare_canberra.py')
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
def test_domain():
    assert p.SHAPE==(600,800)
    assert p.SHAPE[0]*p.SHAPE[1]*30**2==432_000_000
    assert p.TRANSFORM*(0,0)==(674000,6098000)
def test_slope_aspect_and_unknown():
    z=np.tile(np.arange(5,dtype='float32')*30,(5,1));s,a=p.terrain(z,30)
    assert np.isclose(s[2,2],45) and np.isclose(a[2,2],270)
    assert np.isnan(s[0,0]);z[2,2]=np.nan
    assert np.isnan(p.terrain(z,30)[0][2,2])
def test_alignment(tmp_path):
    f=tmp_path/'lc.tif'
    with rasterio.open(f,'w',driver='GTiff',height=2,width=2,count=1,dtype='uint8',crs=p.D['crs'],transform=p.TRANSFORM,nodata=255) as s:s.write(np.array([[112,220],[255,215]],dtype='uint8'),1)
    out,_=p.align(f,True)
    assert np.array_equal(out[:2,:2],[[112,220],[255,215]])
    assert out[-1,-1]==255
def test_incremental_manifest(tmp_path):
    import json
    (tmp_path/'manifest.json').write_text(json.dumps({'domain':p.D,'layers':{'dem':{'file':'dem.bin'}}}))
    assert p.existing_layers(tmp_path)=={'dem':{'file':'dem.bin'}}
    assert p.dea_url(2024).endswith('2024--P1Y_level3.tif')
def test_outside_coverage_rejected(tmp_path):
    import pytest
    f=tmp_path/'outside.tif'
    with rasterio.open(f,'w',driver='GTiff',height=2,width=2,count=1,dtype='uint8',crs=p.D['crs'],transform=rasterio.transform.from_origin(0,0,30,30),nodata=255) as s:s.write(np.full((2,2),112,dtype='uint8'),1)
    with pytest.raises(ValueError,match='No valid raster'):p.align(f,True)


def test_arc_geometry_posts_form_data():
    from unittest.mock import Mock
    session=Mock()
    session.post.return_value.ok=True
    session.post.return_value.json.return_value={'features':[]}
    assert p.arc(session,'https://example.invalid/query',{'objectIds':'1,2'},post=True)=={'features':[]}
    session.post.assert_called_once_with('https://example.invalid/query',data={'objectIds':'1,2'},timeout=90)
    session.get.assert_not_called()

def test_geometry_batches_split_on_transfer_limit(monkeypatch):
    calls=[]
    def fake_arc(session,url,params,post=False):
        ids=list(map(int,params['objectIds'].split(',')))
        calls.append((ids,post))
        if len(ids)>2:
            return {'exceededTransferLimit':True}
        return {'spatialReference':{'wkid':7855},'features':[{'attributes':{'OBJECTID':i}} for i in ids]}
    monkeypatch.setattr(p,'arc',fake_arc)
    rows=p.feature_batch(None,'query',[1,2,3,4],'OBJECTID','')
    assert [r['attributes']['OBJECTID'] for r in rows]==[1,2,3,4]
    assert calls==[([1,2,3,4],True),([1,2],True),([3,4],True)]

def test_post_failure_falls_back_to_short_get(monkeypatch):
    calls=[]
    def fake_arc(session,url,params,post=False):
        calls.append(post)
        if post: raise p.ArcError(404,'Not Found')
        return {'spatialReference':{'wkid':7855},'features':[{'attributes':{'OBJECTID':1}}]}
    monkeypatch.setattr(p,'arc',fake_arc)
    assert len(p.feature_batch(None,'query',[1],'OBJECTID',''))==1
    assert calls==[True,False]

def test_vector_batch_rejects_wrong_id(monkeypatch):
    import pytest
    monkeypatch.setattr(p,'arc',lambda *a,**kw:{'spatialReference':{'wkid':7855},'features':[{'attributes':{'OBJECTID':99}}]})
    with pytest.raises(ValueError,match='Unexpected or duplicate'):
        p.feature_batch(None,'query',[1],'OBJECTID','')
