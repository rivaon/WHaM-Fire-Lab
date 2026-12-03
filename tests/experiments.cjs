const fs=require('node:fs');const F=require('../WillHusnainMarzie-BushfireSpread/src/model.js');
let results=[];
for(const preset of ['forest','valley'])for(const dt of [.25,.125,.0625])for(let seed=42;seed<62;seed++){
 let map=F.makeMap(72,42,preset),s=new F.FireModel(map,{seed,dt,wind:12,moisture:.18,spotting:true});let r=s.run(60);results.push({preset,seed,dt,area_ha:r.hectares,burning:r.burning,boundary:r.edge});
}
fs.writeFileSync('docs/time-step-results.json',JSON.stringify(results,null,2)+'\n');
const summary=[];for(const preset of ['forest','valley'])for(const dt of [.25,.125,.0625]){let rows=results.filter(r=>r.preset===preset&&r.dt===dt),values=rows.map(r=>r.area_ha),mean=values.reduce((a,b)=>a+b,0)/values.length,sd=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(values.length-1));summary.push({preset,dt,mean:+mean.toFixed(3),sd:+sd.toFixed(3),min:Math.min(...values),max:Math.max(...values),active:rows.filter(r=>r.burning).length,boundary:rows.filter(r=>r.boundary).length});}
console.log(JSON.stringify(summary,null,2));fs.writeFileSync('docs/time-step-summary.json',JSON.stringify(summary,null,2)+'\n');
