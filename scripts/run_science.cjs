'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),S=require('../geospatial/science-core.js');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
function load(file,sha,n,type){const b=fs.readFileSync(file);if(!/^[a-f0-9]{64}$/.test(sha)||hash(b)!==sha)throw Error('Input checksum mismatch: '+file);if(b.length!==n*(type==='u1'?1:4))throw Error('Input length mismatch: '+file);return type==='u1'?Uint8Array.from(b):Float32Array.from({length:n},(_,i)=>b.readFloatLE(4*i))}
function save(out,name,a){const b=Buffer.alloc(a.length*4);for(let i=0;i<a.length;i++)b.writeFloatLE(Number.isFinite(a[i])?a[i]:NaN,i*4);fs.writeFileSync(path.join(out,name),b);return {file:name,sha256:hash(b),dtype:'float32 little-endian',nodata:'NaN'}}
function main(){
 if(process.argv.length!==4)throw Error('Usage: node scripts/run_science.cjs CONFIG.json OUTPUT_DIR');
 const configPath=path.resolve(process.argv[2]),config=json(configPath),root=path.dirname(configPath),out=path.resolve(process.argv[3]);const resolve=p=>path.resolve(root,p);
 const manifestPath=resolve(config.rasterManifest),manifest=json(manifestPath),g=manifest.domain,n=g.width*g.height,inputs=manifest.layers;
 const lc=load(path.resolve(path.dirname(manifestPath),inputs.landcover.file),inputs.landcover.sha256,n,'u1'),dem=load(path.resolve(path.dirname(manifestPath),inputs.dem.file),inputs.dem.sha256,n,'f4');
 function additional(a,type){if(!a||!a.source||!a.vintage||!a.units||!a.licence)throw Error('Additional raster requires source, vintage, units, licence');for(const k of ['wkid','bounds','resolution','width','height'])if(JSON.stringify(a.grid?.[k])!==JSON.stringify(g[k]))throw Error('Additional raster grid mismatch: '+k);return load(resolve(a.file),a.sha256,n,type)}
 if(config.fuel?.units!=='class code')throw Error('Fuel units must be class code');
 const fuel=additional(config.fuel,'u1'),opts=config.options||{};
 if(!config.weatherSource||!config.weatherVintage)throw Error('Weather provenance required');
 const run=w=>S.simulate(g,lc,dem,fuel,config.classes,w,config.ignitions,opts),r=run(config.weather);
 if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Output directory must be empty');
 fs.mkdirSync(out,{recursive:true});const layers={arrival:save(out,'arrival.f32',r.arrival),incomingRate:save(out,'rate.f32',r.rate),intensity:save(out,'intensity.f32',r.fireline),endBurn:save(out,'end-burning.f32',r.endBurn)};
 const report={version:S.VERSION,grid:g,config,configSha256:hash(fs.readFileSync(configPath)),inputManifestSha256:hash(fs.readFileSync(manifestPath)),inputHashes:{landcover:inputs.landcover.sha256,dem:inputs.dem.sha256},layers,counts:r.counts,boundaryMinute:Number.isFinite(r.boundary)?r.boundary:null,unknownContactMinute:Number.isFinite(r.unknown)?r.unknown:null,areaHa:r.arrival.reduce((s,t)=>s+(t<=r.horizon?1:0),0)*g.resolution**2/10000,validation:[]};
 for(const o of config.observations||[]){if(o.units!=='binary observed extent'||!Number.isFinite(o.minute)||o.minute<0||o.minute>r.horizon)throw Error('Invalid observation units/time');const observed=additional(o,'u1');report.validation.push({minute:o.minute,source:o.source,vintage:o.vintage,metrics:S.metrics(r.arrival,observed,o.minute)})}
 if(config.population){if(config.population.units!=='people per cell')throw Error('Population must be people per cell, not density');report.population=S.population(r.arrival,additional(config.population,'f4'),r.horizon)}
 if(config.ensemble){const e=S.ensemble(config.ensemble,n,run);report.ensemble={members:e.members,areaHa:e.areas.map(a=>a*g.resolution**2/10000),interpretation:'Equal-weight explicit scenario frequency, not calibrated probability'};layers.frequency=save(out,'frequency.f32',e.frequency)}
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({areaHa:report.areaHa,counts:report.counts,validation:report.validation,output:out},null,2));
}
try{main()}catch(e){console.error(e.message);process.exitCode=1}
