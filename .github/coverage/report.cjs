const {mkdtempSync,copyFileSync,cpSync,realpathSync,readFileSync,writeFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');const {resolve,join,dirname,basename,delimiter}=require('node:path');
const {execFileSync}=require('node:child_process');
const root=resolve(__dirname,'..','..'), work=mkdtempSync(join(tmpdir(),'trackstead-coverage-'));
const pins=['typescript','istanbul-lib-instrument','istanbul-lib-coverage'].map(p=>dirname(dirname(require.resolve(p+'/package.json'))));
const env={...process.env,NODE_PATH:[...new Set(pins)].join(delimiter)};
try {
 for (const f of ['index.html','package.json','server.mjs'])copyFileSync(join(root,f),join(work,f));
 for (const d of ['src','tests'])cpSync(join(root,d),join(work,d),{recursive:true});
 for (const f of ['make-stage.cjs','app-check.mjs','merge-report.cjs'])copyFileSync(join(__dirname,f),join(work,f));
 const run=(args)=>execFileSync(process.execPath,args,{cwd:work,env,stdio:'inherit'});
 run(['make-stage.cjs']);run(['--test','stage/suite.mjs']);run(['--test','app-check.mjs']);run(['merge-report.cjs']);
 const report=readFileSync(join(work,'stage','report.json'),'utf8');
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),readFileSync(join(work,'stage','report-map.json')));
 process.stdout.write(report);writeFileSync(join(__dirname,'coverage-report.json'),report);
} finally {
 const dir=realpathSync(work);
 if(dirname(dir)!==realpathSync(tmpdir()) || !basename(dir).startsWith('trackstead-coverage-'))throw Error('Unexpected temporary workspace');
 rmSync(dir,{recursive:true,force:true});
}
