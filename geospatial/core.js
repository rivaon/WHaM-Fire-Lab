'use strict';
function inside(x,y,rings){let hit=false;for(const r of rings){for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}}return hit;}
function stats(d,rings,lc,dem,slope){let count=0,valid=0,nz=0,ns=0,min=Infinity,max=-Infinity,sum=0,classes={};const [x0,,,y1]=d.bounds,r=d.resolution;const pts=rings.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);if(!pts.length)return {count:0,area:0,valid:0,classes:{},nz:0,ns:0,min:null,max:null,meanSlope:null};let xlo=Infinity,xhi=-Infinity,ylo=Infinity,yhi=-Infinity;for(const x of xs){xlo=Math.min(xlo,x);xhi=Math.max(xhi,x)}for(const y of ys){ylo=Math.min(ylo,y);yhi=Math.max(yhi,y)}for(let y=Math.max(0,Math.floor((y1-yhi)/r));y<Math.min(d.height,Math.ceil((y1-ylo)/r));y++)for(let x=Math.max(0,Math.floor((xlo-x0)/r));x<Math.min(d.width,Math.ceil((xhi-x0)/r));x++){if(!inside(x0+(x+.5)*r,y1-(y+.5)*r,rings))continue;const i=y*d.width+x;count++;if(lc&&[111,112,124,215,216,220].includes(lc[i])){valid++;classes[lc[i]]=(classes[lc[i]]||0)+1;}if(dem&&Number.isFinite(dem[i])){nz++;min=Math.min(min,dem[i]);max=Math.max(max,dem[i]);}if(slope&&Number.isFinite(slope[i])){ns++;sum+=slope[i];}}return {count,area:count*r*r,valid,classes,nz,ns,min:nz?min:null,max:nz?max:null,meanSlope:ns?sum/ns:null};}
function simplePolygon(r){
 if(r.length<3||r.some(p=>p.length!==2||!p.every(Number.isFinite)))return false;
 const n=r.length,orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const on=(a,b,c)=>Math.abs(orient(a,b,c))<1e-7&&c[0]>=Math.min(a[0],b[0])&&c[0]<=Math.max(a[0],b[0])&&c[1]>=Math.min(a[1],b[1])&&c[1]<=Math.max(a[1],b[1]);
 let area=0;const o=r[0];
 for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n];if(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6)return false;area+=(a[0]-o[0])*(b[1]-o[1])-(b[0]-o[0])*(a[1]-o[1]);
 for(let j=i+1;j<n;j++){if(j===i+1||(i===0&&j===n-1))continue;const c=r[j],d=r[(j+1)%n];if(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||((orient(a,b,c)>0)!==(orient(a,b,d)>0)&&(orient(c,d,a)>0)!==(orient(c,d,b)>0)))return false;}}
 return Math.abs(area)>1e-6;
}
if(typeof module!=='undefined')module.exports={inside,stats,simplePolygon};
