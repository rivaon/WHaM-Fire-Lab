'use strict';
// View coordinates are grid-cell units, independent of the scientific grid.
(function(root){
 function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v))}
 function normalize(v,w,h){const z=clamp(v.zoom,1,24);return {zoom:z,x:clamp(v.x,0,w-w/z),y:clamp(v.y,0,h-h/z)}}
 function point(v,w,h,u,q){return {x:v.x+u*w/v.zoom,y:v.y+q*h/v.zoom}}
 function zoomAt(v,w,h,z,u=.5,q=.5){const p=point(v,w,h,u,q);z=clamp(z,1,24);return normalize({zoom:z,x:p.x-u*w/z,y:p.y-q*h/z},w,h)}
 function pan(v,w,h,du,dv){return normalize({zoom:v.zoom,x:v.x-du*w/v.zoom,y:v.y-dv*h/v.zoom},w,h)}
 function fit(v,w,h,box){const [x0,y0,x1,y1]=box;if(!box.every(Number.isFinite)||x1<=x0||y1<=y0)return normalize(v,w,h);const z=clamp(Math.min(w/(1.2*(x1-x0)),h/(1.2*(y1-y0))),1,24);return normalize({zoom:z,x:(x0+x1-w/z)/2,y:(y0+y1-h/z)/2},w,h)}
 function scaleDistance(v,w,res,pixelWidth){const target=w/v.zoom*res*100/pixelWidth;if(!Number.isFinite(target)||target<=0)return 0;const power=10**Math.floor(Math.log10(target));return ([5,2,1].find(n=>n*power<=target)||1)*power}
 const api={normalize,point,zoomAt,pan,fit,scaleDistance};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WHaMView=api;
})(globalThis);
