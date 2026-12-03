'use strict';
const $=id=>document.getElementById(id),F=FireLab,colors=['#36694b','#9baf62','#a99878','#777d78','#497e9a','#e1ccab'];
let map=F.makeMap(),sim,running=false,editing=false,job=0,comparison=null,cursor={x:16,y:36},keyboard=false,accum=0,last=0;
const fireMode=()=>$('mode').value==='fire';
function parameters(){return {wind:+$('wind').value,direction:+$('direction').value,moisture:+$('moisture').value/100,fuel:+$('fuel').value/100,spotting:$('spotting').checked,dt:+$('dt').value,seed:(+$('seed').value)>>>0};}
function outputs(){for(const [id,value]of Object.entries({wind:$('wind').value+' km/h',direction:$('direction').value+'°',moisture:(+$('moisture').value/100).toFixed(2),fuel:(+$('fuel').value/100).toFixed(1)+'×',growth:(+$('growth').value/1000).toFixed(3),lightning:(+$('lightning').value/10000).toFixed(4),speed:$('speed').value+' steps/frame',radius:$('radius').value+' cells'}))$(id+'Out').textContent=value;
$('windArrow').style.transform=`rotate(${+$('direction').value-90}deg)`;$('compassText').textContent='Wind to '+$('direction').value+'°';}
function pause(){running=false;$('play').textContent='Run simulation';}
function reset(){pause();job++;comparison=null;$('ensembleCsv').classList.add('hidden');$('compare').disabled=$('convergence').disabled=!fireMode();$('results').textContent=fireMode()?'Run an ensemble to separate a condition change from random variability.':'Paired comparisons are available in bushfire mode. Follow forest density below.';
 sim=fireMode()?new F.FireModel(map,parameters()):new F.ForestModel(72,parameters().seed,+$('growth').value/1000,+$('lightning').value/10000);outputs();draw();$('message').textContent='Reset. Conditions are fixed for this run.';}
function draw(){let ctx=$('map').getContext('2d'),n=fireMode()?map.n:sim.n,w=720/n,layer=$('layer').value;ctx.clearRect(0,0,720,720);
 for(let i=0;i<n*n;i++){let c;if(!fireMode())c=sim.state[i]===2?'#ff8a42':sim.state[i]===1?'#427b50':'#26382c';else{
 c=colors[map.type[i]];
 if(layer==='height'){let v=Math.max(0,Math.min(1,(map.elevation[i]+50)/250));c=`hsl(${145-v*80} 25% ${20+v*40}%)`;}
 if(layer==='fuel'){let v=sim.remaining[i]/2;c=sim.remaining[i]===0?'#27322b':`hsl(${70+v*65} 40% ${22+v*35}%)`;}
 if(sim.state[i]===2)c='#3d3932';if(sim.state[i]===1)c=(i+Math.round(sim.time*4))%3===0?'#ffcd6e':'#f7793e';
 if(layer==='arrival')c=sim.arrival[i]<0?'#20362c':`hsl(${45-Math.min(1,sim.arrival[i]/Math.max(1,sim.time))*45} 90% ${66-Math.min(1,sim.arrival[i]/Math.max(1,sim.time))*32}%)`;
 }
 ctx.fillStyle=c;ctx.fillRect(i%n*w,Math.floor(i/n)*w,w+.1,w+.1);
 if(fireMode()&&map.type[i]===5&&layer==='land'&&sim.state[i]===0){ctx.fillStyle='#715948';ctx.fillRect(i%n*w+3,Math.floor(i/n)*w+3,4,5);}
 }
 if(fireMode())for(const i of map.ignitions){let x=(i%n+.5)*w,y=(Math.floor(i/n)+.5)*w;ctx.strokeStyle='#fff4cf';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.stroke();}
 if(keyboard&&fireMode()){ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.strokeRect(cursor.x*w,cursor.y*w,w,w);}
 let h=sim.history.at(-1);$('timeValue').textContent=fireMode()?h.time.toFixed(2):h.time;$('burnValue').textContent=h.burning.toLocaleString();$('areaValue').textContent=fireMode()?h.hectares.toFixed(2):(h.density*100).toFixed(1)+'%';$('lastValue').textContent=fireMode()?h.houses:h.trees;
 $('balance').textContent=fireMode()?`Consumed: ${(h.burned*.04).toFixed(2)} ha · Spot ignitions: ${h.spots} · Fuel consumed: ${(h.consumed/Math.max(sim.initialFuel,1)*100).toFixed(1)}%. Balance residual: ${(sim.initialFuel-h.fuel-h.consumed).toExponential(1)} relative units.${h.edge?' Domain boundary reached.':''}`:`Forest density: ${(h.density*100).toFixed(1)}% · p/f: ${sim.f? (sim.p/sim.f).toFixed(1):'∞'} · Periodic boundaries.`;
 drawChart();}
function drawChart(){let c=$('chart'),ctx=c.getContext('2d'),h=sim.history,series=fireMode()?['burning','affected']:['burning','trees'],max=h.reduce((m,v)=>Math.max(m,v[series[0]],v[series[1]]),1),end=Math.max(1,h.at(-1).time);ctx.clearRect(0,0,640,220);ctx.font='14px system-ui';ctx.strokeStyle='#3b4d40';ctx.fillStyle='#b4c5b6';
 for(let k=0;k<4;k++){let y=15+k*55;ctx.beginPath();ctx.moveTo(48,y);ctx.lineTo(625,y);ctx.stroke();ctx.fillText(Math.round(max*(1-k/3)),2,y+5);}
 ctx.fillText('0',48,209);ctx.fillText(end.toFixed(fireMode()?1:0)+(fireMode()?' model min':' ticks'),470,209);
 series.forEach((key,k)=>{ctx.strokeStyle=k?'#d7ef8a':'#ff9562';ctx.lineWidth=2;ctx.beginPath();let stride=Math.max(1,Math.floor(h.length/1000));for(let i=0;i<h.length;i+=stride){let x=48+h[i].time/end*577,y=180-h[i][key]/max*165;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();});}
function advance(){if(fireMode()&&!sim.history.at(-1).burning){pause();$('message').textContent='Fire extinguished. Reset or change a condition.';return;}sim.step();draw();}
function animate(time){if(running&&time-last>70){last=time;for(let i=0;i<+$('speed').value&&running;i++)advance();}requestAnimationFrame(animate);}
$('play').onclick=()=>{if(running)pause();else{if(fireMode()&&!sim.history.at(-1).burning){$('message').textContent='No active fire. Reset or select an ignition on fuel.';return;}running=true;$('play').textContent='Pause simulation';$('message').textContent='Running. Change playback without changing model time.';}};
$('step').onclick=()=>{pause();advance();};$('reset').onclick=reset;
for(const id of ['wind','direction','moisture','fuel','dt','spotting','growth','lightning','seed'])$(id).addEventListener('change',reset);
for(const id of ['wind','direction','moisture','fuel','growth','lightning','speed','radius'])$(id).addEventListener('input',outputs);
$('preset').onchange=()=>{map=F.makeMap(72,parameters().seed,$('preset').value);$('mapTitle').textContent=$('preset').selectedOptions[0].textContent;reset();};
$('layer').onchange=draw;
$('mode').onchange=()=>{document.querySelectorAll('.fire-controls').forEach(e=>e.classList.toggle('hidden',!fireMode()));document.querySelectorAll('.ds-controls').forEach(e=>e.classList.toggle('hidden',fireMode()));$('layer').disabled=!fireMode();$('dimensions').textContent=fireMode()?'72 × 72 cells · 20 m per cell':'72 × 72 cells · periodic lattice';$('timeLabel').textContent=fireMode()?'MODEL TIME':'UPDATE TICKS';$('timeUnit').textContent=fireMode()?'model minutes':'abstract time';$('areaLabel').textContent=fireMode()?'AREA REACHED':'FOREST DENSITY';$('areaUnit').textContent=fireMode()?'hectares, including burning':'fraction of all cells occupied by trees';$('lastLabel').textContent=fireMode()?'HOUSES IGNITED':'LIVING TREES';$('lastUnit').textContent=fireMode()?'of the initial settlement':'cells';$('chartKey').textContent=fireMode()?'Orange: burning · Lime: cumulative cells reached':'Orange: burning · Lime: living trees';$('mapTitle').textContent=fireMode()?$('preset').selectedOptions[0].textContent:'Drossel–Schwabl forest';document.querySelector('.compass').classList.toggle('hidden',!fireMode());legend();reset();};
function legend(){let entries=fireMode()?[...F.TYPES.map((v,i)=>[v,colors[i]]),['Burning','#ff8a42'],['Consumed','#3d3932']]:[['Tree','#427b50'],['Burning','#ff8a42'],['Empty','#26382c']];$('legend').replaceChildren(...entries.map(([name,c])=>{let s=document.createElement('span'),b=document.createElement('i');b.className='swatch';b.style.background=c;s.append(b,document.createTextNode(name));return s;}));}
function paint(x,y){if(!fireMode())return;pause();let brush=$('brush').value,r=+$('radius').value,n=map.n;x=Math.max(0,Math.min(n-1,x));y=Math.max(0,Math.min(n-1,y));cursor={x,y};
 if(brush==='ignite'){let i=y*n+x;if(F.LOAD[map.type[i]]===0){$('message').textContent='Ignition needs forest, grassland or a house.';return;}map.ignitions=[i];}
 else for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){let xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=n||yy>=n||Math.hypot(dx,dy)>r+.1)continue;let i=yy*n+xx;if(brush==='raise'||brush==='lower')map.elevation[i]=Math.max(-50,Math.min(300,map.elevation[i]+(brush==='raise'?5:-5)));else map.type[i]=+brush;}
 reset();$('message').textContent='Map edited. Run restarts with this landscape.';}
function pointer(e){let b=$('map').getBoundingClientRect();paint(Math.floor((e.clientX-b.left)/b.width*map.n),Math.floor((e.clientY-b.top)/b.height*map.n));}
$('map').addEventListener('pointerdown',e=>{if(!fireMode())return;editing=true;keyboard=false;$('map').setPointerCapture(e.pointerId);pointer(e);});$('map').addEventListener('pointermove',e=>{if(editing)pointer(e);});$('map').addEventListener('pointerup',()=>editing=false);$('map').addEventListener('pointercancel',()=>editing=false);
$('map').addEventListener('keydown',e=>{if(!fireMode())return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(e.key)){e.preventDefault();keyboard=true;if(e.key==='ArrowUp')cursor.y--;if(e.key==='ArrowDown')cursor.y++;if(e.key==='ArrowLeft')cursor.x--;if(e.key==='ArrowRight')cursor.x++;cursor.x=Math.max(0,Math.min(71,cursor.x));cursor.y=Math.max(0,Math.min(71,cursor.y));if(e.key==='Enter'||e.key===' ')paint(cursor.x,cursor.y);draw();}});
function metadata(){return {version:'1.0',mode:$('mode').value,params:fireMode()?{...sim.p}:{seed:parameters().seed,p:sim.p,f:sim.f},map:fireMode()?{n:map.n,type:Array.from(map.type),elevation:Array.from(map.elevation),ignitions:map.ignitions}:null};}
function download(name,text){let a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function csv(meta,rows){let q=v=>'"'+String(v).replaceAll('"','""')+'"',keys=Object.keys(rows[0]);return 'metadata,'+q(JSON.stringify(meta))+'\n'+keys.join(',')+'\n'+rows.map(r=>keys.map(k=>q(r[k])).join(',')).join('\n');}
$('csv').onclick=()=>download('wham-'+$('mode').value+'-seed-'+parameters().seed+'.csv',csv(metadata(),sim.history));
async function ensemble(kind){pause();let token=++job,p=parameters(),m=F.cloneMap(map),rows=[],meta=metadata();$('compare').disabled=$('convergence').disabled=true;$('ensembleCsv').classList.add('hidden');
 let altered=kind==='moisture'?{...p,moisture:Math.min(1,p.moisture+.1)}:{...p,dt:p.dt/2};
 for(let i=0;i<20;i++){if(token!==job)return;$('results').textContent=`Computing pair ${i+1} of 20…`;await new Promise(resolve=>setTimeout(resolve,0));if(token!==job)return;let seed=(p.seed+i)>>>0,a=new F.FireModel(m,{...p,seed}).run(),b=new F.FireModel(m,{...altered,seed}).run();rows.push({seed,baseline_ha:a.hectares,changed_ha:b.hectares,delta_ha:b.hectares-a.hectares,baseline_active_at_end:a.burning,changed_active_at_end:b.burning,baseline_boundary:a.edge,changed_boundary:b.edge});}
 let mean=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length,range=k=>`${Math.min(...rows.map(r=>r[k])).toFixed(2)}–${Math.max(...rows.map(r=>r[k])).toFixed(2)}`;
 $('results').textContent=`Baseline: ${mean('baseline_ha').toFixed(2)} ha (${range('baseline_ha')}). ${kind==='moisture'?'Moisture '+altered.moisture.toFixed(2):'Δt '+altered.dt}: ${mean('changed_ha').toFixed(2)} ha (${range('changed_ha')}). Mean paired change: ${mean('delta_ha').toFixed(2)} ha. ${rows.filter(r=>r.baseline_active_at_end||r.changed_active_at_end).length} pairs still burning at 60 min; ${rows.filter(r=>r.baseline_boundary||r.changed_boundary).length} touch a boundary.`;
 comparison={meta:{...meta,comparison:kind,changedParams:altered,horizon:60,count:20},rows};$('ensembleCsv').classList.remove('hidden');$('compare').disabled=$('convergence').disabled=false;}
$('compare').onclick=()=>ensemble('moisture');$('convergence').onclick=()=>ensemble('dt');$('ensembleCsv').onclick=()=>{if(comparison)download('wham-paired-comparison.csv',csv(comparison.meta,comparison.rows));};
legend();reset();requestAnimationFrame(animate);
