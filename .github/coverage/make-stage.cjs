const fs=require('node:fs'),ts=require('typescript'),{createInstrumenter}=require('istanbul-lib-instrument');
fs.mkdirSync('stage/src',{recursive:true});fs.mkdirSync('stage/tests',{recursive:true});
for(const n of ['src/app','src/model','src/audio','server']){
 const isTs=n!=='server',file=n+(isTs?'.ts':'.mjs'),i=createInstrumenter({esModules:true,parserPlugins:isTs?['typescript']:[]});
 const code=i.instrumentSync(fs.readFileSync(file,'utf8'),file);fs.writeFileSync('stage/'+n+(isTs?'.js':'.mjs'),isTs?ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText:code);
 fs.writeFileSync('stage/'+n+'.json',JSON.stringify(i.lastFileCoverage()));
}
for(const name of ['model','review-regressions','audio','app-lifecycle']){
 let content=fs.readFileSync('tests/'+name+'.test.mjs','utf8');
 if(name==='app-lifecycle'){content="const appCounters=[];\n"+content.replace('vm.runInNewContext(source,context);','vm.runInNewContext(source,context);appCounters.push(context.__coverage__);')+"\nimport {after as afterApp} from 'node:test';import fsApp from 'node:fs';afterApp(()=>fsApp.writeFileSync('stage/shipped-ui.json',JSON.stringify(appCounters)));";}
 if(name==='app-lifecycle')content=content.replace(/^\s*const autoboot=.*$/m,()=>String.raw`const autoboot=/demo\(\);\s*(?:cov_\w+\(\)\.s\[\d+\]\+\+;\s*)?requestAnimationFrame\(frame\);\s*$/;`);
 fs.writeFileSync('stage/tests/'+name+'.test.mjs',content);
}
fs.writeFileSync('stage/suite.mjs',["import './tests/audio.test.mjs';","import './tests/model.test.mjs';","import './tests/review-regressions.test.mjs';","import './tests/app-lifecycle.test.mjs';","import {after} from 'node:test';import fs from 'node:fs';after(()=>fs.writeFileSync('stage/model-tests.json',JSON.stringify(globalThis.__coverage__)));"].join('\n'));
