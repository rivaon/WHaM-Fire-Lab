const test=require('node:test'),assert=require('node:assert/strict'),V=require('../geospatial/map-view-core.js');
const w=800,h=600,initial={zoom:1,x:0,y:0};
test('center zoom and reset bounds',()=>{assert.deepEqual(V.zoomAt(initial,w,h,2),{zoom:2,x:200,y:150});assert.deepEqual(V.zoomAt({zoom:2,x:200,y:150},w,h,.2),initial)});
test('pointer anchored zoom keeps the same geographic point',()=>{const p=V.point(initial,w,h,.25,.75),v=V.zoomAt(initial,w,h,4,.25,.75);assert.deepEqual(V.point(v,w,h,.25,.75),p)});
test('pan direction and domain clamping',()=>{const v=V.zoomAt(initial,w,h,2);assert.deepEqual(V.pan(v,w,h,.25,-.25),{zoom:2,x:100,y:225});assert.deepEqual(V.pan(v,w,h,100,-100),{zoom:2,x:0,y:300})});
test('maximum zoom and selected-area framing',()=>{assert.equal(V.zoomAt(initial,w,h,1000).zoom,24);const v=V.fit(initial,w,h,[100,100,200,200]);assert.equal(v.zoom,5);const p=V.point(v,w,h,.5,.5);assert.deepEqual(p,{x:150,y:150})});
test('scale bar represents the current physical view',()=>{assert.equal(V.scaleDistance(initial,w,30,800),2000);assert.equal(V.scaleDistance({zoom:4,x:0,y:0},w,30,800),500)});
test('viewport point maps to correct cell at zoom',()=>{const v=V.zoomAt(initial,w,h,2);assert.deepEqual(V.point(v,w,h,.1,.1),{x:240,y:180})});
