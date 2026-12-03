/* WHaM Fire Lab. Original educational model, not operational fire prediction. */
(function(root){
'use strict';
const TYPES=['Forest','Grassland','Fire trail','Road','Water','House'];
const LOAD=[1,.45,0,0,0,.8], BURN=[5,1.5,0,0,0,7], SUS=[1,1.35,0,0,0,.55];
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
const defaults={wind:12,direction:90,moisture:.18,fuel:1,spotting:true,dt:.25,seed:42};
function probability(rate,dt){return -Math.expm1(-Math.max(0,rate)*dt);}
function makeMap(n=72,seed=42,preset='valley'){
 const random=rng(seed),type=new Uint8Array(n*n),elevation=new Float64Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=y*n+x;
 type[i]=preset==='grass'?1:0;
 if(preset==='valley'){
 type[i]=random()<.23?1:0;
 if(Math.abs(x-(n*.62+Math.sin(y*.11)*4))<1.5)type[i]=4;
 if(Math.abs(y-n*.7)<1)type[i]=3;
 if(x>n*.76&&x<n*.92&&y>n*.32&&y<n*.6&&x%4===0&&y%4===0)type[i]=5;
 elevation[i]=50+100*(.5+.5*Math.sin(x/n*6))*Math.sin(y/n*2.5);
 }
 if(preset==='barrier'&&Math.abs(x-n/2)<1.5)type[i]=2;
 if(preset==='slope')elevation[i]=x*2;
 }
 return {n,type,elevation,ignitions:[Math.floor(n/2)*n+Math.floor(n*.22)]};
}
function cloneMap(m){return {n:m.n,type:Uint8Array.from(m.type),elevation:Float64Array.from(m.elevation),ignitions:[...m.ignitions]};}
class FireModel{
 constructor(map,params={}){this.map=cloneMap(map);this.p={...defaults,...params};this.random=rng(this.p.seed);let len=map.n**2;this.state=new Uint8Array(len);this.remaining=new Float64Array(len);this.arrival=new Float64Array(len).fill(-1);this.initialFuel=0;this.consumed=0;this.time=0;this.spots=0;this.history=[];
 for(let i=0;i<len;i++){this.remaining[i]=LOAD[map.type[i]]*this.p.fuel;this.initialFuel+=this.remaining[i];}
 for(const i of map.ignitions)this.ignite(i);this.record();
 }
 ignite(i){if(this.state[i]===0&&this.remaining[i]>0){this.state[i]=1;this.arrival[i]=this.time;return true;}return false;}
 edgeRate(i,j,dx,dy){let p=this.p,t=this.map.type[j],d=Math.hypot(dx,dy),rad=p.direction*Math.PI/180;
 let alignment=(dx*Math.sin(rad)-dy*Math.cos(rad))/d;
 let slope=Math.atan2(this.map.elevation[j]-this.map.elevation[i],20*d);
 return .22*SUS[t]*this.remaining[j]*Math.max(0,1-p.moisture)**2*Math.exp(.065*p.wind*alignment+3*slope)/d;
 }
 step(){let n=this.map.n,len=n*n,dt=this.p.dt,rates=new Float64Array(len),spotRates=new Float64Array(len),old=this.state.slice();
 for(let i=0;i<len;i++)if(old[i]===1){let x=i%n,y=Math.floor(i/n),type=this.map.type[i];let active=Math.min(dt,this.remaining[i]/(LOAD[type]/BURN[type]));
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;let xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=n||yy>=n)continue;let j=yy*n+xx;if(old[j]===0&&this.remaining[j]>0)rates[j]+=this.edgeRate(i,j,dx,dy)*active;}
 if(this.p.spotting&&this.p.wind>0&&this.random()<probability(.06*this.p.wind/20,active)){
 let angle=this.p.direction*Math.PI/180+(this.random()-.5)*.65,dist=3+this.random()*(4+this.p.wind*.5);
 let xx=Math.round(x+Math.sin(angle)*dist),yy=Math.round(y-Math.cos(angle)*dist);
 if(xx>=0&&yy>=0&&xx<n&&yy<n){let j=yy*n+xx;if(old[j]===0&&this.remaining[j]>0)spotRates[j]+=.65*SUS[this.map.type[j]]*(1-this.p.moisture)**2;}
 }
 let used=Math.min(this.remaining[i],LOAD[type]/BURN[type]*dt);this.remaining[i]-=used;this.consumed+=used;if(this.remaining[i]<1e-10){this.remaining[i]=0;this.state[i]=2;}
 }
 this.time+=dt;
 for(let j=0;j<len;j++)if(old[j]===0&&this.remaining[j]>0){let direct=this.random()<probability(rates[j],1),spot=this.random()<probability(spotRates[j],1);if(direct||spot){this.ignite(j);if(!direct&&spot)this.spots++;}}
 this.record();return this.history.at(-1);
 }
 record(){let burning=0,burned=0,affected=0,houses=0,edge=false,fuel=0;for(let i=0;i<this.state.length;i++){burning+=this.state[i]===1;burned+=this.state[i]===2;affected+=this.state[i]>0;houses+=this.state[i]>0&&this.map.type[i]===5;fuel+=this.remaining[i];if(this.state[i]>0&&(i%this.map.n===0||i%this.map.n===this.map.n-1||i<this.map.n||i>=this.map.n*(this.map.n-1)))edge=true;}
 this.history.push({time:this.time,burning,burned,affected,hectares:affected*.04,houses,spots:this.spots,fuel,consumed:this.consumed,edge});}
 run(until=60){while(this.time<until-1e-9&&this.history.at(-1).burning)this.step();return this.history.at(-1);}
}
class ForestModel{
 constructor(n=72,seed=42,p=.01,f=.0001){this.n=n;this.random=rng(seed);this.p=p;this.f=f;this.time=0;this.state=Uint8Array.from({length:n*n},()=>this.random()<.6?1:0);this.history=[];this.record();}
 step(){let n=this.n,old=this.state,next=old.slice();for(let i=0;i<old.length;i++){
 if(old[i]===2)next[i]=0;
 else if(old[i]===0){if(this.random()<this.p)next[i]=1;}
 else {let x=i%n,y=Math.floor(i/n);let neigh=[y*n+(x+1)%n,y*n+(x+n-1)%n,((y+1)%n)*n+x,((y+n-1)%n)*n+x];if(neigh.some(j=>old[j]===2)||this.random()<this.f)next[i]=2;}
 }this.state=next;this.time++;this.record();return this.history.at(-1);}
 record(){let trees=0,burning=0;for(const v of this.state){trees+=v===1;burning+=v===2;}this.history.push({time:this.time,trees,burning,density:trees/this.state.length});}
}
const api={TYPES,LOAD,BURN,SUS,rng,defaults,probability,makeMap,cloneMap,FireModel,ForestModel};
if(typeof module!=='undefined')module.exports=api;root.FireLab=api;
})(typeof globalThis!=='undefined'?globalThis:this);
