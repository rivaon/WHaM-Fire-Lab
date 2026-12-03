'use strict';
(()=>{
 const by=id=>document.getElementById(id);let inspecting=false;
 function inspectMode(v){inspecting=v;by('map-inspect').setAttribute('aria-pressed',String(v));if(v){if(drawing){setDrawing(false);select(selected,by('selected').textContent)}simUI.finishPlacement();by('cell-inspection').textContent='Click a map cell to inspect it.'}}
 by('map-inspect').onclick=()=>inspectMode(!inspecting);
 for(const id of ['draw','sim-place','reset','reload'])by(id).addEventListener('click',()=>inspectMode(false),true);
 by('suburb').addEventListener('change',()=>inspectMode(false),true);
 by('map-viewport').addEventListener('click',e=>{if(!inspecting||!d)return;const p=mapView.point(e);if(!p)return;const x=Math.floor(p.x),y=Math.floor(p.y);if(x<0||y<0||x>=d.width||y>=d.height)return;e.stopImmediatePropagation();const i=y*d.width+x,f=(k,u)=>Number.isFinite(assets[k]?.[i])?assets[k][i].toFixed(1)+u:'Unavailable';by('cell-inspection').textContent='E '+(d.bounds[0]+(x+.5)*d.resolution)+' m · N '+(d.bounds[3]-(y+.5)*d.resolution)+' m · '+(classes[assets.landcover?.[i]]?.[0]||'Unknown cover')+' · elevation '+f('dem',' m')+' · slope '+f('slope','°')+' · aspect '+f('aspect','°')+' · '+simUI.cellInfo(i)},true);
 function fullscreen(v){by('workspace').classList.toggle('fullscreen',v);document.body.classList.toggle('workspace-full',v);by('map-full').textContent=v?'Exit full screen':'Full screen';by('map-full').setAttribute('aria-pressed',String(v))}
 by('map-full').onclick=()=>fullscreen(!by('workspace').classList.contains('fullscreen'));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){inspectMode(false);fullscreen(false)}});
 for(const [id,targets] of [['opacity-raster',['canvas']],['opacity-vectors',['vectors','infrastructure']],['opacity-fire',['fire-canvas']]])by(id).oninput=()=>targets.forEach(t=>by(t).style.opacity=by(id).value);
 function labels(){const group=by('map-labels');group.replaceChildren();if(!d||!by('show-labels').checked||!by('check-suburbs')?.checked)return;for(const f of features.suburbs||[]){const rs=rings(f);let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const r of rs)for(const p of r){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}x0=Math.max(x0,d.bounds[0]);x1=Math.min(x1,d.bounds[2]);y0=Math.max(y0,d.bounds[1]);y1=Math.min(y1,d.bounds[3]);if(x1<=x0||y1<=y0)continue;let best=null,bd=Infinity;for(let y=0;y<9;y++)for(let x=0;x<9;x++){const p=[x0+(x+.5)*(x1-x0)/9,y0+(y+.5)*(y1-y0)/9],dist=(x-4)**2+(y-4)**2;if(dist<bd&&WHaMDiagnostics.inside(...p,rs)){best=p;bd=dist}}if(!best)continue;const [x,y]=xy(best),t=document.createElementNS(NS,'text');t.setAttribute('x',x);t.setAttribute('y',y);t.setAttribute('class','map-label');t.textContent=f.attributes?.DIVISION_NAME||'';group.append(t)}}
 document.addEventListener('wham-vectors',labels);by('show-labels').onchange=labels;
 function wind(){const speed=Number(by('sim-windSpeed').value),dir=Number(by('sim-windFrom').value);by('wind-arrow').style.transform='rotate('+((dir+180)%360)+'deg)';by('wind-arrow').textContent=speed===0?'·':'↑';by('wind-caption').textContent=Number.isFinite(speed)&&Number.isFinite(dir)?speed+' km/h from '+dir+'°':'Invalid wind'}
 for(const id of ['sim-windSpeed','sim-windFrom'])by(id).addEventListener('input',wind);document.addEventListener('wham-scenario-loaded',wind);wind();
})();
