const test=require('node:test'),a=require('node:assert/strict'),D=require('../geospatial/diagnostics-core.js'),M=require('../geospatial/sim-core.js');
const g={width:3,height:3,resolution:30,bounds:[0,0,90,90],wkid:7855};
const lc=new Uint8Array(9).fill(112),z=new Float32Array(9).fill(600),p={naturalRate:3,wetness:0,windSpeed:0,horizon:60};
test('selection mask and artificial edge',()=>{const m=D.maskFor(g,[[[0,0],[60,0],[60,90],[0,90]]]);a.deepEqual([...m],[1,1,0,1,1,0,1,1,0]);const r=M.simulate(g,lc,z,[4],p,()=>{},m);a.equal(r.counts.outside,3);a.equal(r.arrival[5],Infinity);a.equal(r.selectionContactTime,0);a.equal(r.incomingRate[3],3);a.ok(Number.isNaN(r.incomingRate[4]))});
test('mask rejects outside ignition',()=>{const m=new Uint8Array(9);a.throws(()=>M.simulate(g,lc,z,[4],p,()=>{},m))});
test('series and inclusive time counts',()=>{const s=D.sortedArrival(Float64Array.from([20,0,10,Infinity,10]));a.equal(D.countAt(s,10),3);a.equal(D.countAt(s,9),1);a.equal(D.series(s,20,30,2)[2][1],.36)});
test('A/B disjoint and overlapping counts',()=>{a.deepEqual(D.compare([0,10,Infinity],[0,Infinity,5],10),{both:1,onlyA:1,onlyB:1})});
test('nearby mask and clipped road crossing',()=>{const arr=new Float64Array(9).fill(Infinity);arr[0]=0;const m=D.nearby(arr,g,0);a.deepEqual([...m],[1,1,0,1,1,0,0,0,0]);a.ok(D.featureNear({geometry:{paths:[[[-1000,75],[1000,75]]]}},m,g));a.equal(D.featureNear({geometry:{paths:[[[0,1],[90,1]]]}},m,g),false)});
test('scenario verifies grid and source hashes',()=>{const meta={landcover:{sha256:'a'},dem:{sha256:'b'}},s={schema:2,model:M.VERSION,grid:g,inputs:meta,ignitions:[{index:4}],scope:'domain'};a.equal(D.validateScenario(s,g,meta,M.VERSION),s);a.throws(()=>D.validateScenario(s,g,{...meta,dem:{sha256:'c'}},M.VERSION),/hash mismatch/)});
