const fs=require('node:fs'),C=require('istanbul-lib-coverage'),A=require('node:assert/strict'),cp=require('node:child_process');
const files=['src/app','src/model','src/audio','server'],cov=C.createCoverageMap({});
for(const f of files)cov.addFileCoverage(require('./stage/'+f+'.json'));
function merge(data){for(const [f,entry] of Object.entries(data))for(const k of ['statementMap','branchMap','fnMap'])A.deepEqual(entry[k],cov.fileCoverageFor(f).data[k]);cov.merge(data);}
(async()=>{
 merge(require('./stage/model-tests.json'));for(const c of require('./stage/shipped-ui.json'))merge(c);merge(require('./stage/ui.json'));
 fs.writeFileSync('stage/server-preload.cjs',"const S=require('node:http').Server;const listen=S.prototype.listen;S.prototype.listen=function(port,host,callback){this.once('listening',()=>process.send({port:this.address().port,requested:[port,host]}));return listen.call(this,0,'127.0.0.1',callback)};process.on('message',()=>process.send(JSON.parse(JSON.stringify(globalThis.__coverage__))));");
 for(const f of ['index.html'])fs.copyFileSync(f,'stage/'+f);
 fs.copyFileSync('src/style.css','stage/src/style.css');
 fs.copyFileSync('package.json','stage/preview-metadata.txt');
 const launch=env=>cp.fork('server.mjs',[],{cwd:'stage',execArgv:['--require','./server-preload.cjs'],stdio:['ignore','ignore','inherit','ipc'],env});
 const defaults={...process.env};delete defaults.SERVE_DIR;delete defaults.HOST;delete defaults.PORT;
 const preview=async (env,expected,exercise)=>{
  const child=launch(env);
  const wait=()=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{clean();reject(Error('preview timeout'));},5000);
   const fail=code=>{clean();reject(Error('preview exited '+code));};
   const receive=v=>{clean();resolve(v);};
   const clean=()=>{clearTimeout(timer);child.removeListener('message',receive);child.removeListener('exit',fail);};
   child.once('message',receive);child.once('exit',fail);
  });
  const exited=new Promise(resolve=>child.once('exit',resolve));
  try{
   const {port,requested}=await wait();A.deepEqual(requested,expected);
   if(exercise)await exercise((path,method='GET')=>fetch('http://127.0.0.1:'+port+path,{method,signal:AbortSignal.timeout(3000)}));
   const got=wait();child.send('coverage');merge(await got);
  }finally{child.kill();await exited;}
 };
 await preview({...defaults,SERVE_DIR:'.',HOST:'127.0.0.1',PORT:'0'},[0,'127.0.0.1'],async request=>{
  for(const [path,local] of [['/','index.html'],['/src/style.css','src/style.css'],['/src/app.js','src/app.js']]){
   const r=await request(path);A.equal(r.status,200);A.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync('stage/'+local));
  }
  const head=await request('/src/app.js','HEAD');A.equal(head.status,200);
  A.match(head.headers.get('content-type'),/javascript/);A.equal(await head.text(),'');
  const meta=await request('/preview-metadata.txt');A.equal(meta.status,200);A.equal(meta.headers.get('content-type'),'application/octet-stream');
  const method=await request('/','POST');A.equal(method.status,405);A.equal(method.headers.get('allow'),'GET, HEAD');
  for(const path of ['/.private-fixture','/missing']){const r=await request(path);A.equal(r.status,404);A.equal(await r.text(),'Not found');}
 });
 await preview(defaults,[4173,'127.0.0.1']);
 fs.writeFileSync('stage/report-map.json',JSON.stringify(cov.toJSON()));
 const rep={scope:cov.files(),total:cov.getCoverageSummary().toJSON(),files:Object.fromEntries(cov.files().map(n=>[n,cov.fileCoverageFor(n).toSummary().toJSON()]))};fs.writeFileSync('stage/report.json',JSON.stringify(rep,null,2)+'\n');console.log(rep.total.lines,rep.total.statements,rep.total.branches);
})().catch(e=>{console.error(e);process.exitCode=1});
