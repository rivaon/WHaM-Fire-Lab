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
