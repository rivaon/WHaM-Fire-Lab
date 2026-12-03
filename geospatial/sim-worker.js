'use strict';
importScripts('sim-core.js');
self.onmessage=({data})=>{try{const {grid,landcover,dem,ignitions,params}=data;const result=WHaMSim.simulate(grid,landcover,dem,ignitions,params,n=>self.postMessage({type:'progress',n}));self.postMessage({type:'result',result},[result.arrival.buffer])}catch(e){self.postMessage({type:'error',message:e.message})}};
