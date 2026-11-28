import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});await copyFile('index.html','dist/index.html');await mkdir('dist/src',{recursive:true});for(const f of ['app.js','audio.js','model.js','style.css'])await copyFile('src/'+f,'dist/src/'+f);console.log('Static build written to dist/');
