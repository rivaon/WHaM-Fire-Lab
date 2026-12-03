'use strict';
importScripts('sim-core.js');
self.onmessage=({data})=>{try{const {grid,landcover,dem,ignitions,params,mask}=data;const result=WHaMSim.simulate(grid,landcover,dem,ignitions,params,n=>self.postMessage({type:'progress',n}),mask);self.postMessage({type:'result',result},[result.arrival.buffer,result.incomingRate.buffer])}catch(e){self.postMessage({type:'error',message:e.message})}};
