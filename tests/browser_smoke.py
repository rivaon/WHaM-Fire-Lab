"""Offline browser integration test. All data are explicitly synthetic fixtures, not Canberra observations.
Requires playwright and Chromium. Run from any directory: python tests/browser_smoke.py
"""
import functools, hashlib, http.server, json, os, shutil, struct, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    for folder in ('geospatial','data'): shutil.copytree(ROOT/folder,root/folder,ignore=shutil.ignore_patterns('*.bin','manifest.json','vegetation.json','suburbs.json','roads.json','water.json','buildings.json'))
    cat=json.loads((root/'data/phase2-manifest.json').read_text()); d=cat['domain']; a=root/'geospatial/assets';a.mkdir(exist_ok=True)
    raw=bytes([112])*(d['width']*d['height']); (a/'test.bin').write_bytes(raw)
    dem=struct.pack('<f',600.0)*(d['width']*d['height']);(a/'test-dem.bin').write_bytes(dem)
    manifest={'domain':d,'layers':{'landcover':{'file':'test.bin','sha256':hashlib.sha256(raw).hexdigest()},'dem':{'file':'test-dem.bin','sha256':hashlib.sha256(dem).hexdigest()}}}; (a/'manifest.json').write_text(json.dumps(manifest))
    x,y,X,Y=d['bounds'];r=[[x,y],[x+12000,y],[x+12000,Y],[x,Y],[x,y]]
    for key in ('suburbs','water'):
        source=next(s for s in cat['vectors'] if s['id']==key)
        features=[{'attributes':{'DIVISION_NAME':'TEST SUBURB'},'geometry':{'rings':[r]}}] if key=='suburbs' else []
        (a/(key+'.json')).write_text(json.dumps({'wkid':7855,'bounds':d['bounds'],'source':source,'accessed_utc':'SYNTHETIC FIXTURE','features':features}))
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium') or None,headless=True,args=['--no-sandbox'])
            page=browser.new_page(viewport={'width':1200,'height':950}); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('https://**/*',lambda route:route.abort())
            page.goto(f'http://127.0.0.1:{server.server_port}/geospatial/');page.wait_for_function("document.querySelector('#reload') && !document.querySelector('#reload').disabled && document.querySelector('#stats').innerText.includes('100%')")
            assert '432 km²' in page.locator('#stats').inner_text();page.select_option('#suburb','0');assert '216 km²' in page.locator('#stats').inner_text()
            page.click('#map-zoom-in');assert '2.0×' in page.locator('#map-zoom-level').inner_text()
            page.click('#draw'); b=page.locator('#map-viewport').bounding_box();
            for px,py in [(0.1,0.1),(0.4,0.1),(0.4,0.4),(0.1,0.4)]:page.mouse.click(b['x']+b['width']*px,b['y']+b['height']*py)
            page.click('#finish');assert '9.72 km²' in page.locator('#stats').inner_text()
            page.click('#map-zoom-reset');assert '9.72 km²' in page.locator('#stats').inner_text()
            page.click('#map-zoom-in');b=page.locator('#map-viewport').bounding_box()
            page.mouse.move(b['x']+b['width']*.5,b['y']+b['height']*.5);page.mouse.down();page.mouse.move(b['x']+b['width']*.65,b['y']+b['height']*.5,steps=5);page.mouse.up()
            assert page.evaluate('mapView.state().x')<200
            page.click('#map-zoom-reset');page.click('#draw'); b=page.locator('#map').bounding_box();
            for px,py in [(0.2,0.2),(0.8,0.8),(0.2,0.8),(0.8,0.2)]:page.mouse.click(b['x']+b['width']*px,b['y']+b['height']*py)
            page.click('#finish');assert 'Invalid polygon' in page.locator('#messages').inner_text();page.click('#reset');assert '432 km²' in page.locator('#stats').inner_text()
            page.click('#draw')
            for px,py in [(0.1,0.1),(0.4,0.1),(0.4,0.4),(0.1,0.4)]:page.mouse.click(b['x']+b['width']*px,b['y']+b['height']*py)
            assert page.locator('#selection circle').count()==4
            page.click('#finish');assert 'Custom polygon' in page.locator('#selected').inner_text();assert '38.88 km²' in page.locator('#stats').inner_text()
            page.fill('#sim-horizon','10');page.fill('#sim-wetness','0');page.fill('#sim-windSpeed','0')
            page.click('#map-zoom-in');page.click('#sim-place');page.locator('#map-viewport').scroll_into_view_if_needed();b=page.locator('#map-viewport').bounding_box()
            page.mouse.click(b['x']+b['width']*.5,b['y']+b['height']*.5)
            assert '1 ignition' in page.locator('#sim-count').inner_text()
            marker=page.locator('#sim-ignitions circle');assert abs(float(marker.get_attribute('cx'))-400)<2 and abs(float(marker.get_attribute('cy'))-300)<2
            page.click('#map-zoom-reset');assert '1 ignition' in page.locator('#sim-count').inner_text()
            page.click('#sim-place');page.click('#sim-run')
            page.wait_for_function("document.querySelector('#sim-status').textContent.startsWith('Computed in')")
            assert '0.45 ha reached' in page.locator('#sim-summary').inner_text()
            page.select_option('#sim-layer','arrival');assert '10 min' in page.locator('#sim-legend').inner_text()
            page.select_option('#sim-layer','rate');assert 'm/min' in page.locator('#sim-legend').inner_text()
            page.click('#sim-pin');assert 'A 0.45 ha' in page.locator('#sim-compare').inner_text()
            page.select_option('#sim-layer','difference');assert 'Both' in page.locator('#sim-legend').inner_text()
            page.select_option('#sim-layer','progress');page.click('#map-full');assert page.locator('#workspace').evaluate("e=>e.classList.contains('fullscreen')")
            page.click('#map-full');page.click('#map-inspect');page.locator('#map-viewport').scroll_into_view_if_needed();b=page.locator('#map-viewport').bounding_box()
            page.mouse.click(b['x']+b['width']*.5,b['y']+b['height']*.5);assert '600.0 m' in page.locator('#cell-inspection').inner_text();page.click('#map-inspect')
            with page.expect_download() as download: page.click('#sim-export')
            saved=Path(tmp)/'scenario.json';download.value.save_as(saved);assert json.loads(saved.read_text())['schema']==2
            page.locator('#sim-file').set_input_files(saved);page.wait_for_function("document.querySelector('#sim-status').textContent.includes('input hashes verified')")
            page.click('#sim-run');page.wait_for_function("document.querySelector('#sim-status').textContent.startsWith('Computed in')")
            assert '0.45 ha reached' in page.locator('#sim-summary').inner_text()
            page.evaluate("document.querySelector('#sim-time').value=0;document.querySelector('#sim-time').dispatchEvent(new Event('input'))")
            assert '0.09 ha reached' in page.locator('#sim-summary').inner_text()
            page.fill('#sim-horizon','20');page.locator('#sim-wetness').focus()
            assert page.locator('#sim-export').is_disabled()
            # Explicitly synthetic research input, never copied into the real data directory.
            fuel=bytes([1])*len(raw);fuel_path=root/'fixture.u8';fuel_path.write_bytes(fuel)
            cfg={'fuel':{'file':'fixture.u8','sha256':hashlib.sha256(fuel).hexdigest(),'grid':d,'units':'class code','source':'SYNTHETIC TEST','vintage':'fixture','licence':'test'},'classes':{'1':{'model':'grass','type':'natural','curing':90,'source':'SYNTHETIC TEST'}},'weatherSource':'SYNTHETIC TEST','weatherVintage':'fixture','weather':[{'start':0,'wind':0,'from':270,'moisture':8}],'ignitions':[400+300*d['width']],'options':{'horizon':1}}
            config_path=root/'fixture.json';config_path.write_text(json.dumps(cfg))
            page.locator('#research-panel summary').click();page.locator('#research-config').set_input_files(config_path);page.locator('#research-fuel').set_input_files(fuel_path)
            page.click('#research-run');page.wait_for_function("document.querySelector('#research-status').textContent.startsWith('Showing research arrival')")
            assert not page.locator('#research-canvas').evaluate('e=>e.hidden');assert json.loads(page.locator('#research-summary').inner_text())['areaHa']==.09
            page.click('#research-hide');assert page.locator('#research-canvas').evaluate('e=>e.hidden');page.click('#research-show');assert not page.locator('#research-canvas').evaluate('e=>e.hidden')
            page.select_option('#research-layer','coverage');assert 'known input' in page.locator('#research-legend').inner_text()
            (a/'test.bin').write_bytes(bytes([220])*len(raw));page.click('#reload');page.wait_for_function("!document.querySelector('#reload').disabled && document.querySelector('#messages').innerText.includes('Checksum mismatch')")
            assert 'Unavailable' in page.locator('#stats').inner_text();assert not errors,errors
            browser.close()
    finally:server.shutdown();server.server_close()
print('Browser smoke: raster, polygon selection, simulated arrival, scenario invalidation and corrupted asset rejection passed')
