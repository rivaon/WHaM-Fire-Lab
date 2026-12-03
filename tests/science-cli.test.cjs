'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
const cli=path.resolve(__dirname,'../scripts/run_science.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
test('CLI complete fixture, unknown coverage and failure leaves no partial output',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'wham-cli-'));
 try{
  const g={width:3,height:1,resolution:30,bounds:[0,0,90,30],wkid:7855},lc=Buffer.from([112,112,112]),dem=Buffer.alloc(12),fuel=Buffer.from([1,255,1]),obs=Buffer.from([1,1,0]);
  for(let i=0;i<3;i++)dem.writeFloatLE(600,i*4);
  function write(name,b){fs.writeFileSync(path.join(root,name),b);return {file:name,sha256:hash(b)}}
  function descriptor(name,b,units){return {...write(name,b),grid:g,source:'SYNTHETIC TEST',vintage:'fixture',licence:'fixture',units}}
  const layers={landcover:write('lc.bin',lc),dem:write('dem.bin',dem)};
  fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify({domain:g,layers}));
  const weather=[{start:0,wind:0,from:270,grassMoisture:8}];
  const c={rasterManifest:'manifest.json',fuel:descriptor('fuel.u8',fuel,'class code'),classes:{1:{model:'grass',type:'natural',curing:90,source:'SYNTHETIC TEST'}},weatherSource:'fixture',weatherVintage:'fixture',weather,ignitions:[0],options:{horizon:60},observations:[{...descriptor('obs.u8',obs,'binary observed extent'),minute:60,coverageSource:'fixture'}],ensemble:[weather,weather]};
  const config=path.join(root,'config.json'),out=path.join(root,'out');fs.writeFileSync(config,JSON.stringify(c));
  const run=dir=>cp.spawnSync(process.execPath,[cli,config,dir],{encoding:'utf8'});
  const r=run(out);a.equal(r.status,0,r.stderr);const report=JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8'));a.equal(report.areaHa,.09);a.equal(report.validation[0].metrics.unknown,1);a.equal(report.validation[0].observationOnlyMetrics.fn,1);const freq=fs.readFileSync(path.join(out,'frequency.f32'));a.equal(freq.readFloatLE(0),1);a.ok(Number.isNaN(freq.readFloatLE(4)));a.equal(freq.readFloatLE(8),0);for(const layer of Object.values(report.layers))a.equal(hash(fs.readFileSync(path.join(out,layer.file))),layer.sha256);
  c.observations[0].sha256='0'.repeat(64);fs.writeFileSync(config,JSON.stringify(c));const failed=path.join(root,'failed');a.notEqual(run(failed).status,0);a.equal(fs.existsSync(failed),false);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
