'use strict';
// Research-only modules; no operational prediction or inferred fuel data.
(function(root){
const M=typeof module!=='undefined'&&module.exports?require('./sim-core.js'):root.WHaMSim;
const VERSION='wham-science-2';
function bounded(v,lo,hi,name){if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Invalid '+name+'; expected '+lo+'–'+hi);return v}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function grassHead(u,mc,c,type='natural'){
 bounded(u,0,80,'10 m wind km/h');bounded(mc,2,24,'grass moisture %');bounded(c,0,100,'curing %');
 if(!['natural','cut','eaten'].includes(type))throw Error('Invalid grass type');
 if(type==='eaten'&&u<5)throw Error('Eaten-out grass equation unavailable below 5 km/h');
 if(c<=20)return 0;
 const moisture=mc<12?Math.exp(-.108*mc):Math.max(0,u<10?.684-.0342*mc:.547-.0228*mc);
 const curing=1.036/(1+103.99*Math.exp(-.0996*(c-20)));
 const k=u<5?.054+(type==='natural'?.269:.209)*u:(type==='natural'?1.4:type==='cut'?1.1:.55)+(type==='natural'?.838:type==='cut'?.705:.357)*(u-5)**.844;
 return k*moisture*curing*1000/60;
}
function vestaHead(u,mc,df,load,height,waf){
 bounded(u,0,80,'10 m wind km/h');bounded(mc,0,40,'forest moisture %');bounded(df,0,10,'drought factor');bounded(load,0,30,'surface fuel t/ha');bounded(height,0,5,'understorey height m');bounded(waf,1,10,'wind adjustment divisor');
 const md=mc<=4.1?1:mc>24?0:clamp(.9082+.1206*mc-.03106*mc**2+.001853*mc**3-.00003467*mc**4,0,1);
 const f=md*clamp(1.008/(1+104.9*Math.exp(-.9306*df)),0,1),u2=u/waf,ws=load/10;
 const r1=(u2<=2?.03:.03+.05024*(u2-1)**.92628*ws**.79928)*f;
 const r2=.19591*u2**.8257*ws**.4672*height**.495*f,r3=.05235*u**1.19128*f;
 const logistic=x=>1/(1+Math.exp(-x)),p2=load<1?0:logistic(-23.9315+1.7033*u2+12.0822*f+.95236*load),p3=r2<.3?0:logistic(-32.3074+.2951*u+26.8734*f);
 const r12=r1*(1-p2)+r2*p2;
 return {rate:(p2<.5?r12:r12*(1-p3)+r3*p3)*1000/60,p2,p3};
}
function intensity(heat,consumed,rate){return bounded(heat,0,50000,'heat kJ/kg')*bounded(consumed,0,50,'consumed kg/m²')*bounded(rate,0,1e6,'rate m/min')/60}
function checkWeather(w,horizon){if(!Array.isArray(w)||!w.length||w.length>1000||w[0]?.start!==0)throw Error('Weather must start at elapsed minute zero');let last=-1;for(const v of w){if(!v||typeof v!=='object')throw Error('Invalid weather row');bounded(v.start,0,horizon,'weather minute');if(v.start<=last)throw Error('Weather starts must strictly increase');last=v.start;bounded(v.wind,0,80,'wind');bounded(v.from,0,360,'wind from');if(v.moisture!==undefined)bounded(v.moisture,0,40,'dead moisture %');if(v.grassMoisture!==undefined)bounded(v.grassMoisture,2,24,'grass dead moisture %');if(v.forestMoisture!==undefined)bounded(v.forestMoisture,0,40,'forest dead moisture %');if(v.drought!==undefined)bounded(v.drought,0,10,'drought factor')}return w}
function edgeArrival(t,length,weather,horizon,rateAt){let remain=length;for(let k=0;k<weather.length;k++){const end=k+1<weather.length?weather[k+1].start:horizon;if(end<=t)continue;const start=Math.max(t,weather[k].start),rate=rateAt(k);if(!Number.isFinite(rate)||rate<0)throw Error('Invalid edge rate');const distance=rate*(end-start);if(rate>0&&distance>=remain)return start+remain/rate;remain-=distance;t=end}return Infinity}
function validateInputs(g,lc,dem,fuel,classes,weather,horizon){
 if(!Number.isInteger(g.width)||!Number.isInteger(g.height)||g.width<1||g.height<1||g.width*g.height>2e6||!Number.isFinite(g.resolution)||g.resolution<=0)throw Error('Invalid grid');
 const n=g.width*g.height;if([lc,dem,fuel].some(a=>a?.length!==n))throw Error('Input grid mismatch');bounded(horizon,1,1440,'horizon');checkWeather(weather,horizon);
 if(!classes||typeof classes!=='object'||Array.isArray(classes)||!Object.keys(classes).length)throw Error('Fuel class table required');
 for(const [id,c]of Object.entries(classes)){if(!/^([1-9][0-9]?)$/.test(id)||!c||typeof c.source!=='string'||!c.source.trim())throw Error('Fuel classes require numeric ID and source');if(c.model==='grass'){bounded(c.curing,0,100,'curing');for(const w of weather)grassHead(w.wind,w.grassMoisture??w.moisture,c.curing,c.type)}else if(c.model==='vesta-dry'){for(const w of weather)vestaHead(w.wind,w.forestMoisture??w.moisture,w.drought,c.load,c.height,c.waf)}else throw Error('Unsupported fuel model');if(c.consumed!==undefined)bounded(c.consumed,0,50,'consumed kg/m²');if(c.residence!==undefined)bounded(c.residence,.01,120,'residence min');}
 for(const id of fuel)if(id!==0&&id!==255&&!Object.hasOwn(classes,id))throw Error('Unmapped fuel class '+id);
 return n
}
function simulate(g,lc,dem,fuel,classes,weather,ignitions,opts={},progress=()=>{},mask=null){
 const horizon=opts.horizon??120,n=validateInputs(g,lc,dem,fuel,classes,weather,horizon),direction=bounded(opts.directionGain??.035,0,.08,'direction gain'),slope=bounded(opts.slopeGain??3,0,6,'slope gain');
 if(mask&&mask.length!==n)throw Error('Invalid selection mask');if(opts.heat!==undefined)bounded(opts.heat,0,50000,'heat kJ/kg');
 const arrival=new Float64Array(n).fill(Infinity),rate=new Float32Array(n).fill(NaN),valid=new Uint8Array(n),coverage=new Uint8Array(n),counts={eligible:0,unknown:0,excluded:0,outside:0};for(let i=0;i<n;i++){if(mask&&!mask[i]){counts.outside++;continue}if(!Number.isFinite(dem[i])||![111,112,124,215,216,220].includes(lc[i])||fuel[i]===255){counts.unknown++;continue}coverage[i]=1;if([111,112].includes(lc[i])&&Object.hasOwn(classes,fuel[i])){valid[i]=1;counts.eligible++}else counts.excluded++}
 const heads=weather.map(w=>Object.fromEntries(Object.entries(classes).map(([id,c])=>[id,c.model==='grass'?grassHead(w.wind,w.grassMoisture??w.moisture,c.curing,c.type):vestaHead(w.wind,w.forestMoisture??w.moisture,w.drought,c.load,c.height,c.waf).rate])));
 if(!Array.isArray(ignitions)||!ignitions.length||ignitions.length>100)throw Error('Expected 1–100 ignition indices');const heap=new M.Heap();for(const i of new Set(ignitions)){if(!Number.isInteger(i)||i<0||i>=n||!valid[i])throw Error('Ignition outside known eligible fuel');arrival[i]=0;heap.push(i,0)}
 let boundary=Infinity,unknown=Infinity,selectionBoundary=Infinity,reached=0;for(let item;(item=heap.pop())!==null;){const [i,t]=item;if(t!==arrival[i])continue;if(++reached%10000===0)progress(reached);const x=i%g.width,y=Math.floor(i/g.width);if(x===0||y===0||x===g.width-1||y===g.height-1)boundary=Math.min(boundary,t);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=g.width||yy>=g.height)continue;const j=yy*g.width+xx;if(mask&&!mask[j]){selectionBoundary=Math.min(selectionBoundary,t);continue}if(!coverage[j])unknown=Math.min(unknown,t);if(!valid[j]||(dx&&dy&&(!valid[y*g.width+xx]||!valid[yy*g.width+x])))continue;const L=g.resolution*Math.hypot(dx,dy),theta=Math.atan2(dem[j]-dem[i],L);const end=edgeArrival(t,L,weather,horizon,k=>{const a=heads[k][fuel[i]],b=heads[k][fuel[j]];if(!a||!b)return 0;const w=weather[k],bearing=(w.from+180)*Math.PI/180,dot=(dx*Math.sin(bearing)-dy*Math.cos(bearing))/Math.hypot(dx,dy);return (2*a*b/(a+b))*Math.exp(clamp(direction*w.wind*(dot-1)+slope*theta,-8,8))});if(end<=horizon&&end<arrival[j]){arrival[j]=end;rate[j]=L/(end-t);heap.push(j,end)}}}
 const fireline=new Float32Array(n).fill(NaN),endBurn=new Float32Array(n).fill(NaN);for(let i=0;i<n;i++)if(Number.isFinite(arrival[i])){const c=classes[fuel[i]];if(c.residence!==undefined)endBurn[i]=arrival[i]+c.residence;if(c.consumed!==undefined&&opts.heat!==undefined&&Number.isFinite(rate[i]))fireline[i]=intensity(opts.heat,c.consumed,rate[i])}
 return {arrival,rate,fireline,endBurn,coverage,counts,boundary,unknown,selectionBoundary,horizon,reached};
}
function metrics(arr,observed,t,mask=null){bounded(t,0,1440,'observation minute');if(arr.length!==observed.length||mask&&mask.length!==arr.length)throw Error('Validation grid mismatch');let tp=0,fp=0,fn=0,tn=0,unknown=0;for(let i=0;i<arr.length;i++){if(![0,1,255].includes(observed[i]))throw Error('Observed mask must be 0, 1 or 255');if(mask&&!mask[i]||observed[i]===255){unknown++;continue}const p=arr[i]<=t,o=observed[i]===1;if(p&&o)tp++;else if(p)fp++;else if(o)fn++;else tn++}const ratio=(a,b)=>b?a/b:null;return {tp,fp,fn,tn,unknown,iou:ratio(tp,tp+fp+fn),dice:ratio(2*tp,2*tp+fp+fn),precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),areaBias:ratio(tp+fp,tp+fn)}}
function ensemble(members,n,run){if(!Array.isArray(members)||!members.length||members.length>100)throw Error('Provide 1–100 explicit members');const hits=new Uint32Array(n),known=new Uint32Array(n),areas=[];let horizon;for(const member of members){const r=run(member);if(r.arrival.length!==n||r.coverage&&r.coverage.length!==n)throw Error('Ensemble grid mismatch');if(horizon!==undefined&&r.horizon!==horizon)throw Error('Ensemble horizon mismatch');horizon=r.horizon;let count=0;for(let i=0;i<n;i++){if(r.coverage&&!r.coverage[i])continue;known[i]++;if(r.arrival[i]<=r.horizon){hits[i]++;count++}}areas.push(count)}return {frequency:Float32Array.from(hits,(x,i)=>known[i]===members.length?x/members.length:NaN),areas,members:members.length}}
function population(arr,pop,t){bounded(t,0,1440,'population minute');if(arr.length!==pop.length)throw Error('Population grid mismatch');let reached=0,total=0,missing=0;for(let i=0;i<pop.length;i++){const v=pop[i];if(Number.isNaN(v)){if(arr[i]<=t)missing++;continue}if(!Number.isFinite(v)||v<0)throw Error('Invalid population count');total+=v;if(arr[i]<=t)reached+=v}return {reached,total,missingReachedCells:missing}}
const api={VERSION,grassHead,vestaHead,intensity,checkWeather,edgeArrival,simulate,metrics,ensemble,population};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WHaMScience=api;
})(globalThis);
