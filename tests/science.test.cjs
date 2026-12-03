const test=require('node:test'),a=require('node:assert/strict'),S=require('../geospatial/science-core.js');
const close=(x,y)=>a.ok(Math.abs(x-y)<1e-7,x+' vs '+y);
test('grass equations and units at breakpoint',()=>{close(S.grassHead(5,8,100),1.4*Math.exp(-.864)*1.036/(1+103.99*Math.exp(-.0996*80))*1000/60);a.equal(S.grassHead(5,8,20),0);a.throws(()=>S.grassHead(4,8,90,'eaten'))});
test('Vesta phase I flat no wind reference',()=>{const r=S.vestaHead(0,4,10,1,0,2);close(r.rate,.03*(1.008/(1+104.9*Math.exp(-.9306*10)))* (1-r.p2)*1000/60);a.equal(r.p3,0);a.equal(S.vestaHead(10,25,10,10,.5,2).rate,0)});
test('weather interval integration and zero-rate wait',()=>{const w=[{start:0},{start:5}];close(S.edgeArrival(0,30,w,20,k=>k?5:2),9);close(S.edgeArrival(0,30,w,20,k=>k?5:0),11)});
test('Byram units',()=>close(S.intensity(18000,.5,6),900));
const g={width:3,height:1,resolution:30},lc=Uint8Array.from([112,112,112]),z=Float32Array.from([600,600,600]),fuel=Uint8Array.from([1,1,1]),classes={1:{model:'grass',type:'natural',curing:90,source:'fixture',consumed:.5,residence:2}},w=[{start:0,wind:0,from:270,moisture:8,drought:10}];
test('flat graph uses empirical head rate and diagnostic residence',()=>{const r=S.simulate(g,lc,z,fuel,classes,w,[0],{horizon:720,heat:18000});close(r.arrival[1],30/S.grassHead(0,8,90));a.ok(Math.abs(r.endBurn[1]-r.arrival[1]-2)<1e-5);a.ok(Number.isFinite(r.fireline[1]));a.ok(Number.isNaN(r.fireline[0]))});
test('unknown fuel remains excluded',()=>{const r=S.simulate(g,lc,z,Uint8Array.from([1,255,1]),classes,w,[0],{horizon:720});a.equal(r.arrival[2],Infinity);a.equal(r.counts.unknown,1)});
test('validation ignores unknown observations',()=>{const r=S.metrics([0,10,Infinity,0],[1,0,1,255],10);a.equal(r.iou,1/3);a.equal(r.dice,.5);a.equal(r.unknown,1)});
test('ensemble frequency and explicit population counts',()=>{const e=S.ensemble([0,1],2,k=>({arrival:[0,k?0:Infinity],horizon:10}));a.deepEqual([...e.frequency],[1,.5]);a.deepEqual(e.areas,[1,2]);a.equal(S.population([0,Infinity],[10,20],10).reached,10)});
test('missing metadata and weather chronology rejected',()=>{a.throws(()=>S.simulate(g,lc,z,fuel,{1:{model:'grass'}},w,[0]));a.throws(()=>S.checkWeather([{...w[0],start:1}],20))});

test('forest phase II is disabled below one tonne per hectare',()=>{a.equal(S.vestaHead(20,8,8,.5,.3,3).p2,0)});
test('forest moisture above 24 can be represented in a time series',()=>{const r=S.simulate(g,lc,z,fuel,{1:{model:'vesta-dry',load:10,height:.5,waf:3,source:'fixture'}},[{...w[0],moisture:30}],[0],{horizon:60});a.equal(r.reached,1)});
test('fuel model-specific moisture overrides common moisture',()=>{const r=S.simulate(g,lc,z,fuel,classes,[{...w[0],moisture:30,grassMoisture:8}],[0],{horizon:720});close(r.arrival[1],30/S.grassHead(0,8,90))});
test('unknown and outside selection are excluded from ensemble frequency',()=>{const r=S.simulate(g,lc,z,Uint8Array.from([1,255,1]),classes,w,[0],{horizon:720},()=>{},Uint8Array.from([1,1,0]));a.deepEqual(r.counts,{eligible:1,unknown:1,excluded:0,outside:1});a.deepEqual([...r.coverage],[1,0,0]);const e=S.ensemble([0,1],3,()=>r);a.equal(e.frequency[0],1);a.ok(Number.isNaN(e.frequency[1]));a.ok(Number.isNaN(e.frequency[2]))});
test('invalid heat is rejected even for an ignition-only run',()=>a.throws(()=>S.simulate(g,lc,z,fuel,classes,w,[0],{horizon:1,heat:-1})));
test('invalid observed class is rejected even outside mask',()=>a.throws(()=>S.metrics([0],[8],0,[0])));
test('masked validation reports unknown instead of false negative',()=>{const r=S.metrics([0,Infinity],[1,1],1,[1,0]);a.equal(r.tp,1);a.equal(r.fn,0);a.equal(r.unknown,1)});

// Independent rounded reference values: Vesta Mk 2 user's guide, Table F/R1,
// low productivity young fuels, moisture effect 1.0. At MC=4, DF=10 the
// exact equation gives a factor just below one; compare with table rounding.
test('Vesta guide R1 reference cells',()=>{for(const [wind,expected] of [[10,.17],[25,2.17],[50,5.53]])a.ok(Math.abs(S.vestaHead(wind,4,10,7,.2,3).rate*.06-expected)<.015)});
test('explicit grass moisture works without forest-only drought or common moisture',()=>{const r=S.simulate(g,lc,z,fuel,classes,[{start:0,wind:0,from:270,grassMoisture:8}],[0],{horizon:720});close(r.arrival[1],30/S.grassHead(0,8,90))});
