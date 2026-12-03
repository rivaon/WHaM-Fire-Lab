'use strict';
importScripts('sim-core.js','science-core.js');
self.onmessage=({data})=>{try{const {grid,landcover,dem,fuel,classes,weather,ignitions,options,mask}=data;const result=WHaMScience.simulate(grid,landcover,dem,fuel,classes,weather,ignitions,options,reached=>self.postMessage({type:'progress',reached}),mask);self.postMessage({type:'result',result},[result.arrival.buffer,result.rate.buffer,result.fireline.buffer,result.endBurn.buffer,result.coverage.buffer])}catch(e){self.postMessage({type:'error',message:e.message})}};
