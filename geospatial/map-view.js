'use strict';
const mapView=(()=>{
 const viewport=document.getElementById('map-viewport'),stage=document.getElementById('map-stage');
 let grid=null,v={zoom:1,x:0,y:0},drag=null,suppressClick=false;
 const by=id=>document.getElementById(id),C=WHaMView;
 function fractions(e){const b=viewport.getBoundingClientRect();return {u:(e.clientX-b.left-viewport.clientLeft)/viewport.clientWidth,q:(e.clientY-b.top-viewport.clientTop)/viewport.clientHeight}}
 function point(e){if(!grid)return null;const {u,q}=fractions(e);return C.point(v,grid.width,grid.height,u,q)}
 function render(){if(!grid)return;const w=grid.width,h=grid.height;
  stage.style.transform='translate('+(-100*v.x*v.zoom/w)+'%, '+(-100*v.y*v.zoom/h)+'%) scale('+v.zoom+')';
  by('map-zoom-level').textContent=v.zoom.toFixed(1)+'×';
  by('map-zoom-in').disabled=v.zoom>=24;by('map-zoom-out').disabled=v.zoom<=1;
  by('map-extent').textContent=(w*grid.resolution/v.zoom/1000).toFixed(2)+' × '+(h*grid.resolution/v.zoom/1000).toFixed(2)+' km visible';
  const distance=C.scaleDistance(v,w,grid.resolution,viewport.clientWidth);
  by('map-scale-line').style.width=(distance/(w*grid.resolution/v.zoom)*viewport.clientWidth)+'px';
  by('map-scale-text').textContent=distance>=1000?(distance/1000)+' km':distance+' m';
  stage.style.setProperty('--marker-scale',1/v.zoom);
 }
 function zoom(z,u=.5,q=.5){if(!grid)return;v=C.zoomAt(v,grid.width,grid.height,z,u,q);render()}
 function reset(){if(!grid)return;v={zoom:1,x:0,y:0};render()}
 function fitSelection(){if(!grid||!selected.length)return;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const r of selected)for(const p of r){const [x,y]=xy(p);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(grid.width,x1);y1=Math.min(grid.height,y1);v=C.fit(v,grid.width,grid.height,[x0,y0,x1,y1]);render()}
 function editing(){return by('map').classList.contains('drawing')||by('map').classList.contains('placing')}
 viewport.addEventListener('wheel',e=>{if(!grid)return;e.preventDefault();const {u,q}=fractions(e);const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?viewport.clientHeight:1);zoom(v.zoom*Math.exp(-Math.max(-500,Math.min(500,delta))*.002),u,q)},{passive:false});
 viewport.addEventListener('pointerdown',e=>{if(!grid||!e.isPrimary||![0,1].includes(e.button)||(editing()&&!e.shiftKey&&e.button!==1))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...v},moved:false};if(e.button===1)e.preventDefault()});
 viewport.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<4)return;if(!drag.moved){drag.moved=true;viewport.setPointerCapture(e.pointerId);viewport.classList.add('panning')}v=C.pan(drag.start,grid.width,grid.height,dx/viewport.clientWidth,dy/viewport.clientHeight);render();e.preventDefault()});
 function end(e){if(!drag||drag.id!==e.pointerId)return;if(drag.moved){suppressClick=true;setTimeout(()=>{suppressClick=false},0)}drag=null;viewport.classList.remove('panning')}
 viewport.addEventListener('pointerup',end);viewport.addEventListener('pointercancel',end);viewport.addEventListener('lostpointercapture',end);
 viewport.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)end(e)});
 viewport.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation()}},true);
 viewport.addEventListener('keydown',e=>{if(!grid||e.target!==viewport)return;const moves={ArrowLeft:[.15,0],ArrowRight:[-.15,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]};if(moves[e.key]){v=C.pan(v,grid.width,grid.height,...moves[e.key]);render()}else if(['+','='].includes(e.key))zoom(v.zoom*2);else if(e.key==='-')zoom(v.zoom/2);else if(e.key==='Home')reset();else return;e.preventDefault()});
 by('map-zoom-in').onclick=()=>zoom(v.zoom*2);by('map-zoom-out').onclick=()=>zoom(v.zoom/2);by('map-zoom-reset').onclick=reset;by('map-fit').onclick=fitSelection;
 new ResizeObserver(render).observe(viewport);
 return {init:g=>{grid=g;reset()},point,state:()=>({...v})};
})();
