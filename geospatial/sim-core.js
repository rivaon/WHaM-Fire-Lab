'use strict';
/* Phase 3 baseline: deterministic graph arrival times, NOT an empirical fire model. */
(function(root){
 const VERSION='wham-mtt-baseline-2';
 const DEFAULTS=Object.freeze({naturalRate:3,cropRate:2,crops:false,wetness:.2,windSpeed:15,windFrom:270,windGain:.035,slopeGain:3,horizon:120});
 const limits={naturalRate:[.01,60],cropRate:[.01,60],wetness:[0,1],windSpeed:[0,80],windFrom:[0,360],windGain:[0,.08],slopeGain:[0,6],horizon:[1,720]};
 function params(p={}){const v={...DEFAULTS,...p};for(const [k,[lo,hi]] of Object.entries(limits))if(!Number.isFinite(v[k])||v[k]<lo||v[k]>hi)throw Error('Invalid '+k+' ('+lo+'–'+hi+')');if(typeof v.crops!=='boolean')throw Error('Invalid crops');return Object.fromEntries(Object.keys(DEFAULTS).map(k=>[k,v[k]]))}
 function checkGrid(g,lc,dem){if(!Number.isInteger(g.width)||!Number.isInteger(g.height)||g.width<1||g.height<1||!Number.isFinite(g.resolution)||g.resolution<=0)throw Error('Invalid grid');const n=g.width*g.height;if(n>2000000||lc?.length!==n||dem?.length!==n)throw Error('Missing or mismatched land cover / elevation');return n}
 function fuel(code,p){return code===112?p.naturalRate:code===111&&p.crops?p.cropRate:0}
 function eligible(i,lc,dem,p){return Number.isFinite(dem[i])&&fuel(lc[i],p)>0}
 // Bearing is meteorological wind FROM, clockwise from grid north.
 function directionFactor(dx,dy,dist,dz,p){const bearing=(p.windFrom+180)*Math.PI/180;const dot=(dx*Math.sin(bearing)-dy*Math.cos(bearing))/Math.hypot(dx,dy);const theta=Math.atan2(dz,dist);return Math.exp(Math.max(-8,Math.min(8,p.windGain*p.windSpeed*dot+p.slopeGain*theta)))}
 function edgeMinutes(i,j,dx,dy,g,lc,dem,p){if(!eligible(i,lc,dem,p)||!eligible(j,lc,dem,p)||p.wetness===1)return Infinity;const dist=g.resolution*Math.hypot(dx,dy),a=fuel(lc[i],p),b=fuel(lc[j],p),r=2*a*b/(a+b)*(1-p.wetness)**2*directionFactor(dx,dy,dist,dem[j]-dem[i],p);return dist/r}
 class Heap{constructor(){this.ids=[];this.ts=[]}push(id,t){let i=this.ids.length;this.ids.push(id);this.ts.push(t);while(i>0){const q=(i-1)>>1;if(this.ts[q]<=t)break;this.ids[i]=this.ids[q];this.ts[i]=this.ts[q];i=q}this.ids[i]=id;this.ts[i]=t}pop(){if(!this.ids.length)return null;const id=this.ids[0],t=this.ts[0],lastId=this.ids.pop(),lastT=this.ts.pop();if(this.ids.length){let i=0;while(i*2+1<this.ids.length){let k=i*2+1;if(k+1<this.ids.length&&this.ts[k+1]<this.ts[k])k++;if(this.ts[k]>=lastT)break;this.ids[i]=this.ids[k];this.ts[i]=this.ts[k];i=k}this.ids[i]=lastId;this.ts[i]=lastT}return [id,t]}}
 const OFFSETS=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
 function simulate(g,lc,dem,ignitions,options={},progress=()=>{},mask=null){
  const n=checkGrid(g,lc,dem),p=params(options),arrival=new Float64Array(n);arrival.fill(Infinity);
  if(mask&&mask.length!==n)throw Error('Invalid simulation mask');const incomingRate=new Float32Array(n);incomingRate.fill(NaN);const valid=new Uint8Array(n),counts={eligible:0,unknown:0,excluded:0,outside:0};
  for(let i=0;i<n;i++){if(mask&&!mask[i]){counts.outside++;continue}if(!Number.isFinite(dem[i])||![111,112,124,215,216,220].includes(lc[i]))counts.unknown++;else if(eligible(i,lc,dem,p)){valid[i]=1;counts.eligible++}else counts.excluded++}
  if(!Array.isArray(ignitions)||!ignitions.length||ignitions.length>100)throw Error('Choose 1–100 ignition cells');
  const heap=new Heap();for(const i of new Set(ignitions)){if(!Number.isInteger(i)||i<0||i>=n||!valid[i])throw Error('Ignition must be on an eligible cell with known elevation');arrival[i]=0;heap.push(i,0)}
  let reached=0,boundaryTime=Infinity,unknownContactTime=Infinity,selectionContactTime=Infinity;
  for(let item;(item=heap.pop())!==null;){const [i,t]=item;if(t!==arrival[i])continue;if(t>p.horizon)break;reached++;const x=i%g.width,y=Math.floor(i/g.width);if(x===0||y===0||x===g.width-1||y===g.height-1)boundaryTime=Math.min(boundaryTime,t);
   if(reached%10000===0)progress(reached);
   for(const [dx,dy] of OFFSETS){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=g.width||yy>=g.height)continue;const j=yy*g.width+xx;if(mask&&!mask[j]){selectionContactTime=Math.min(selectionContactTime,t);continue}
    if(!Number.isFinite(dem[j])||![111,112,124,215,216,220].includes(lc[j]))unknownContactTime=Math.min(unknownContactTime,t);
    if(!valid[j])continue;
    // Conservative corner rule: no passage between cells touching only diagonally across excluded fuel.
    if(dx&&dy&&(!valid[y*g.width+xx]||!valid[yy*g.width+x]))continue;
    const travel=edgeMinutes(i,j,dx,dy,g,lc,dem,p),next=t+travel;
    if(next<=p.horizon&&next<arrival[j]){arrival[j]=next;incomingRate[j]=g.resolution*Math.hypot(dx,dy)/travel;heap.push(j,next)}
   }
  }
  return {arrival,incomingRate,counts,reached,boundaryTime,unknownContactTime,selectionContactTime,params:p,version:VERSION};
 }
 function summarize(arrival,time,res){let cells=0;for(const t of arrival)if(t<=time)cells++;return {cells,hectares:cells*res*res/10000}}
 const api={VERSION,DEFAULTS,params,fuel,eligible,directionFactor,edgeMinutes,simulate,summarize,Heap};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WHaMSim=api;
})(globalThis);
