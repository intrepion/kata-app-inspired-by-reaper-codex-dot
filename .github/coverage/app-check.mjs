import A from 'node:assert/strict';import fs from 'node:fs';import {test,after} from 'node:test';import {resolveObjectURL} from 'node:buffer';
const html=fs.readFileSync('index.html','utf8');let seq=0;
function buffer(ch,n,rate){const data=Array.from({length:ch},()=>new Float32Array(n));return {numberOfChannels:ch,length:n,sampleRate:rate,duration:n/rate,getChannelData:i=>data[i],copyToChannel(x,i){data[i].set(x)}}}
class AudioContext{static last;constructor(){AudioContext.last=this;this.currentTime=0;this.destination={};this.notes=[];}async resume(){}async decodeAudioData(){return this.next??buffer(1,2000,100)}createBuffer(...a){return buffer(...a)} createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(t){return t}}}createStereoPanner(){return {pan:{value:0},connect(t){return t}}}createBufferSource(){const n={connect(t){return t},start(){},stop(){this.stopped=true}};this.notes.push(n);return n;}}

async function boot(){
 let frame,waveCalls=0;const downloaded=[],els=new Map(),docEvents=new Map();
 function make(id=''){const attrs={},ls=new Map();return {id,value:'',innerHTML:'',textContent:'',dataset:{},style:{setProperty(){}},classList:{add(){},remove(){}},setAttribute(k,v){attrs[k]=v},getAttribute:k=>attrs[k],showModal(){this.open=true},close(){this.open=false;this.onclose?.()},open:false,
 addEventListener(k,f){ls.set(k,f)},fire(k,more={}){const ev={target:this,currentTarget:this,preventDefault(){},...more};return this['on'+k]?.(ev)??ls.get(k)?.(ev);},click(){if(this.download)downloaded.push([this.download,this.href]);else if(!this.disabled)return this.fire('click')},
 getBoundingClientRect:()=>({left:0,top:0,bottom:400}),closest(){return null;}}}
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))els.set('#'+id,make(id));
 const q=s=>{if(s==='dialog[open]')return [...els.values()].find(x=>x.open);if(!els.has(s))els.set(s,make(s));return els.get(s)};
 Object.assign(globalThis,{document:{querySelector:q,querySelectorAll:s=>s!==String.raw`[data-wave]`?[]:[...q(`#lanes`).innerHTML.matchAll(/data-wave="([^"]+)"/g)].map(([,wave])=>({dataset:{wave},getContext:()=>({beginPath(){},moveTo(){},lineTo(){},stroke(){waveCalls++}})})),createElement:()=>make(),addEventListener:(k,f)=>docEvents.set(k,f)},window:{addEventListener(){}},AudioContext,requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame(){}});
 await import('./stage/src/app.js?fixture='+(++seq));
 function capture(fn){const t=setTimeout;globalThis.setTimeout=(f,ms)=>{if(ms<1000)return t(f,ms)};return Promise.resolve().then(fn).finally(()=>globalThis.setTimeout=t);}
 return {e:id=>q('#'+id),downloaded,capture,waves:()=>waveCalls,ctx:AudioContext.last,tick:()=>frame(),key:(key,o={})=>docEvents.get('keydown')({key,code:key,target:make(),preventDefault(){},...o})};
}
test('demo can be split without source edits; history and edit fields preserve the session',async()=>{
 const u=await boot(),{e}=u;A.match(e('counts').textContent,/4 tracks.*6 clips/);A.match(e('selection-summary').textContent,/Low end/);
 e('ruler').fire('click',{clientX:240});e('split').click();A.match(e('counts').textContent,/7 clips/);
 e('undo').click();A.match(e('counts').textContent,/6 clips/);e('redo').click();A.match(e('counts').textContent,/7 clips/);
 const clip=e('lanes').innerHTML.match(/data-clip="([^"]+)"/)[1];e('lanes').fire('click',{target:{closest:s=>s==='[data-clip]'?{dataset:{clip}}:null}});e('duplicate').click();A.match(e('counts').textContent,/8 clips/);e('delete').click();A.match(e('counts').textContent,/7 clips/);
 e('add').click();A.match(e('counts').textContent,/5 tracks/);
 e('session-name').value='My session';e('session-name').fire('change');e('bpm').value='180';e('bpm').fire('change');A.equal(e('bpm').value,'180');
 e('snap').click();A.equal(e('snap').getAttribute('aria-pressed'),'false');e('loop').click();A.equal(e('loop').getAttribute('aria-pressed'),'true');
 e('ruler').fire('keydown',{key:'Home'});A.match(e('time').textContent,/00:00.000/);
});
test('native project round trip and confirm-protected reset preserve source and clips',async()=>{
 const u=await boot(),{e}=u;await u.capture(()=>e('save').click());
 const [name,url]=u.downloaded[0];A.match(name,/\.trackstead$/);const raw=await resolveObjectURL(url).text(),data=JSON.parse(raw);A.equal(data.clips.length,6);A.equal(data.sources.length,4);
 e('new').click();A.equal(e('replace-dialog').open,true);e('cancel-replace').click();A.match(e('counts').textContent,/6 clips/);
 e('new').click();e('confirm-replace').click();A.match(e('counts').textContent,/1 tracks.*0 clips/);
 await e('play').click();A.match(e('notice').textContent,/Import audio/);
 const f=e('project-file');f.files=[{size:4,text:async()=>'{bad'}];await f.fire('change');A.match(e('notice').textContent,/open/i);
});
test('live transport schedules current mix, stops and follows the audio time',async()=>{
 const u=await boot(),{e,ctx}=u;const lanes=e('lanes'),id=lanes.innerHTML.match(/data-track="([^"]+)"/)[1];const target=(action)=>({closest:s=>s==='[data-action]'?{dataset:{id,action}}:null});
 lanes.fire('click',{target:target('mute')});A.match(lanes.innerHTML,/aria-label="Mute Soft rhythm" aria-pressed="true"/);e('mixer-channels').fire('change',{target:{dataset:{mix:'pan',id},value:'-.5'}});
 const mix={dataset:{mix:'pan',id},value:'-.5',previousElementSibling:{}};e('mixer-channels').fire('input',{target:mix});A.equal(mix.previousElementSibling.textContent,'50 L');
 await e('play').click();A.ok(ctx.notes.length>0);const scheduled=ctx.notes.length;A.equal(e('transport-status').textContent,'PLAYING');
 ctx.currentTime=1.5;u.tick();A.match(e('time').textContent,/00:01.500/);e('stop').click();A.ok(ctx.notes.every(n=>n.stopped));
 lanes.fire('click',{target:target('mute')});e('home').click();await e('play').click();A.ok(ctx.notes.length-scheduled>scheduled);
 ctx.currentTime=30;u.tick();A.match(e('time').textContent,/00:00.000/);
});
test('inspector edits clip bounds and pointer trim records a reversible change',async()=>{
 const u=await boot(),{e}=u;
 for(const [field,val] of [['clip-name','Trimmed bass'],['clip-start','1'],['clip-duration','5'],['clip-offset','2'],['clip-gain','0.75'],['clip-in','1'],['clip-out','1']])e(field).value=val;
 const id=e('lanes').innerHTML.match(/data-track="([^"]+)"/)[1];e('clip-track').value=id;
 e('clip-form').fire('submit');A.match(e('selection-summary').textContent,/Trimmed bass.*5.00/);
 e('clip-duration').value='100';e('clip-form').fire('submit');A.match(e('notice').textContent,/must fit/);A.match(e('selection-summary').textContent,/5.00/);
 const lanes=e('lanes'),picked=[...lanes.innerHTML.matchAll(/data-clip="([^"]+)"[^>]*>[\s\S]*?(?=data-clip="|$)/g)].find(m=>m[0].includes('Trimmed bass'))[1];
 const clipEl={dataset:{clip:picked},style:{},classList:{add(){}},setPointerCapture(){}},touch={dataset:{trim:'left'},closest:()=>clipEl};
 lanes.fire('pointerdown',{target:touch,button:0,clientX:10,clientY:20,pointerId:1});
 lanes.fire('pointermove',{clientX:58,clientY:20});lanes.fire('pointerup');
 A.match(e('notice').textContent,/Clip adjusted/);A.doesNotMatch(e('selection-summary').textContent,/5.00/);
 u.key('z',{ctrlKey:true});A.match(e('notice').textContent,/Undo|undone/i);
});
test('clip moves and right trim use pointer threshold and store an undoable edit',async()=>{
 const u=await boot(),{e}=u;const lanes=e('lanes'), clip=[...lanes.innerHTML.matchAll(/data-clip="([^"]+)"/g)][0][1],clipEl={dataset:{clip},style:{},classList:{add(){}},setPointerCapture(){}};
 function drag(mode,dx,finish='pointerup'){const target={dataset:{trim:mode},closest:()=>clipEl};lanes.fire('pointerdown',{target,button:0,clientX:40,clientY:20,pointerId:4});lanes.fire('pointermove',{clientX:40+dx,clientY:20});lanes.fire(finish);}
 drag(undefined,1,'pointercancel');A.equal(clipEl.style.left,undefined);
 drag(undefined,96);A.equal(clipEl.style.left,'90px');A.match(e('notice').textContent,/Clip adjusted/);
 drag('right',-48);A.match(e('selection-summary').textContent,/8.75 s/);
 e('undo').click();A.match(e('lanes').innerHTML,/left:90px;width:480px/);
});
test('stereo export builds real WAV; cancellation keeps previously selected session',async()=>{
 const u=await boot(),{e}=u;
 globalThis.OfflineAudioContext=class extends AudioContext{constructor(c,n,rate){super();this.out=buffer(c,n,rate)}async startRendering(){return this.out;}};
 e('open').click();A.equal(e('replace-dialog').open,true);e('cancel-replace').click();A.match(e('counts').textContent,/6 clips/);
 await u.capture(()=>e('export').click());const [name,url]=u.downloaded[0];A.match(name,/\.wav$/);const bytes=Buffer.from(await resolveObjectURL(url).arrayBuffer());
 A.equal(bytes.toString('ascii',0,4),'RIFF');A.equal(bytes.readUInt16LE(22),2);A.equal(bytes.readUInt32LE(24),44100);A.match(e('notice').textContent,/Stereo WAV exported/);
 e('new').click();e('confirm-replace').click();await e('export').click();A.match(e('notice').textContent,/Add some audio/);A.equal(u.downloaded.length,1);
});
test('local import snapshots source with no upload and rejects unsupported source without losing edits',async()=>{
 const u=await boot(),{e,ctx}=u;const f=e('audio-file'), initial=e('counts').textContent;
 f.files=[];await f.fire('change');A.equal(e('counts').textContent,initial);
 f.files=[{name:'Too large',size:31*1024*1024}];await f.fire('change');A.match(e('notice').textContent,/30 MB/);
 ctx.next=buffer(3,100,50);f.files=[{name:'Surround.wav',size:44,arrayBuffer:async()=>new ArrayBuffer(44)}];await f.fire('change');A.match(e('notice').textContent,/mono or stereo/);
 ctx.next=buffer(1,1,1000);f.files=[{name:'Click.wav',size:44,arrayBuffer:async()=>new ArrayBuffer(44)}];await f.fire('change');A.match(e('notice').textContent,/between 0.01 and 120/);
 ctx.next=buffer(1,200,100);f.files=[{name:'Voice.wav',size:44,arrayBuffer:async()=>new ArrayBuffer(44)}];await f.fire('change');A.match(e('notice').textContent,/imported locally/);A.match(e('counts').textContent,/7 clips/);A.match(e('selection-summary').textContent,/Voice.wav.*2.00/);A.ok(u.waves()>0);
});
test('native project successfully reopens with audio; mismatched source leaves current session unchanged',async()=>{
 const u=await boot(),{e,ctx}=u;await u.capture(()=>e('save').click());const [,url]=u.downloaded[0];const raw=await resolveObjectURL(url).text(),f=e('project-file');
 e('new').click();e('confirm-replace').click();A.match(e('counts').textContent,/0 clips/);
 f.files=[{size:raw.length,text:async()=>raw}];await f.fire('change');A.match(e('notice').textContent,/Project opened, including its audio/);A.match(e('counts').textContent,/6 clips/);
 ctx.next=buffer(1,100,100);f.files=[{size:raw.length,text:async()=>raw}];await f.fire('change');A.match(e('notice').textContent,/extends beyond its audio/);A.match(e('counts').textContent,/6 clips/);
});
test('loop wraps transport back to the beginning under the same fake audio clock',async()=>{
 const u=await boot(),{e,ctx}=u;e('loop').click();await e('play').click();const first=ctx.notes.length;ctx.currentTime=30;u.tick();
 await Promise.resolve();await Promise.resolve();u.tick();
 A.ok(ctx.notes.length>first);A.match(e('time').textContent,/00:00.000/);e('stop').click();
});
test('keyboard editing respects input focus and modal; track arm/mix state stays in the intended lane',async()=>{
 const u=await boot(),{e}=u;const lanes=e('lanes'),track=lanes.innerHTML.match(/data-track="([^"]+)"/)[1];const action=x=>({closest:s=>s==='[data-action]'?{dataset:{id:track,action:x}}:null});
 lanes.fire('click',{target:action('select-track')});lanes.fire('click',{target:action('arm')});A.match(e('notice').textContent,/Track armed/);
 await e('record').click();A.match(e('notice').textContent,/Microphone recording requires/);
 lanes.fire('click',{target:action('arm')});A.match(e('notice').textContent,/Track disarmed/);await e('record').click();A.match(e('notice').textContent,/Arm a track/);
 const slider={dataset:{mix:'gain',id:track},value:'0',previousElementSibling:{}};e('mixer-channels').fire('input',{target:slider});A.match(slider.previousElementSibling.textContent,/dB/);e('mixer-channels').fire('change',{target:slider});
 const pan={dataset:{mix:'pan',id:track},value:'0',previousElementSibling:{}};e('mixer-channels').fire('input',{target:pan});A.equal(pan.previousElementSibling.textContent,'C');pan.value='.25';e('mixer-channels').fire('input',{target:pan});A.equal(pan.previousElementSibling.textContent,'25 R');
 e('mixer-channels').fire('input');e('mixer-channels').fire('change');
 e('ruler').fire('click',{clientX:240});const initial=e('counts').textContent;
 u.key('s',{target:{closest:()=>true}});A.equal(e('counts').textContent,initial);
 e('help').click();u.key('s');A.equal(e('counts').textContent,initial);e('close-help').click();u.key('s');A.match(e('counts').textContent,/7 clips/);
 u.key('d');A.match(e('counts').textContent,/8 clips/);u.key('Delete');A.match(e('counts').textContent,/7 clips/);
 u.key('z',{metaKey:true});A.match(e('counts').textContent,/8 clips/);u.key('z',{ctrlKey:true,shiftKey:true});A.match(e('counts').textContent,/7 clips/);
 e('session-name').value='';e('session-name').fire('change');A.equal(e('session-name').value,'Untitled session');
 e('bpm').value='0';e('bpm').fire('change');A.equal(e('bpm').value,'96');e('zoom').value='60';e('zoom').fire('change');A.ok(e('timeline').style.width);
});
after(()=>fs.writeFileSync('stage/ui.json',JSON.stringify(globalThis.__coverage__??{})));
