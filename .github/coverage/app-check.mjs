import A from 'node:assert/strict';import fs from 'node:fs';import {test,after} from 'node:test';import {resolveObjectURL} from 'node:buffer';
const html=fs.readFileSync('index.html','utf8');let seq=0;
function buffer(ch,n,rate){const data=Array.from({length:ch},()=>new Float32Array(n));return {numberOfChannels:ch,length:n,sampleRate:rate,duration:n/rate,getChannelData:i=>data[i],copyToChannel(x,i){data[i].set(x)}}}
class AudioContext{static last;constructor(){AudioContext.last=this;this.currentTime=0;this.destination={};this.notes=[];}async resume(){}async decodeAudioData(){return this.next??buffer(1,2000,100)}createBuffer(...a){return buffer(...a)} createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(t){return t}}}createStereoPanner(){return {pan:{value:0},connect(t){return t}}}createBufferSource(){const n={connect(t){return t},start(){},stop(){this.stopped=true}};this.notes.push(n);return n;}}

async function boot(){
 let frame,waveCalls=0;const downloaded=[],els=new Map(),docEvents=new Map(),winEvents=new Map(),laneBoxes=[];
 function make(id=''){const attrs={},ls=new Map();return {id,value:'',innerHTML:'',textContent:'',dataset:{},style:{setProperty(){}},classList:{add(){},remove(){}},setAttribute(k,v){attrs[k]=v},getAttribute:k=>attrs[k],showModal(){this.open=true},close(){this.open=false;this.onclose?.()},open:false,
 addEventListener(k,f){ls.set(k,f)},fire(k,more={}){const ev={target:this,currentTarget:this,preventDefault(){},...more};return this['on'+k]?.(ev)??ls.get(k)?.(ev);},click(){if(this.download)downloaded.push([this.download,this.href]);else if(!this.disabled)return this.fire('click')},
 getBoundingClientRect:()=>({left:0,top:0,bottom:400}),closest(){return null;}}}
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))els.set('#'+id,make(id));
 const q=s=>{if(s==='dialog[open]')return [...els.values()].find(x=>x.open);if(!els.has(s))els.set(s,make(s));return els.get(s)};
 Object.assign(globalThis,{document:{querySelector:q,querySelectorAll:s=>s==='.lane'?laneBoxes:s!==String.raw`[data-wave]`?[]:[...q(`#lanes`).innerHTML.matchAll(/data-wave="([^"]+)"/g)].map(([,wave])=>({dataset:{wave},getContext:()=>({beginPath(){},moveTo(){},lineTo(){},stroke(){waveCalls++}})})),createElement:()=>make(),addEventListener:(k,f)=>docEvents.set(k,f)},window:{addEventListener(k,f){winEvents.set(k,f)}},AudioContext,requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame(){}});
 await import('./stage/src/app.js?fixture='+(++seq));
 function capture(fn){const t=setTimeout;globalThis.setTimeout=(f,ms)=>{if(ms<1000)return t(f,ms)};return Promise.resolve().then(fn).finally(()=>globalThis.setTimeout=t);}
 return {e:id=>q('#'+id),downloaded,capture,laneBoxes,unload:e=>winEvents.get('beforeunload')(e),waves:()=>waveCalls,ctx:AudioContext.last,tick:()=>frame(),key:(key,o={})=>docEvents.get('keydown')({key,code:key,target:make(),preventDefault(){},...o})};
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
test('recording handles denied permission and saves a synthetic take to the armed track',async()=>{
 const u=await boot(),{e,ctx}=u,lanes=e('lanes'),id=lanes.innerHTML.match(/data-track="([^"]+)"/)[1];
 lanes.fire('click',{target:{closest:s=>s==='[data-action]'?{dataset:{id,action:'arm'}}:null}});
 const former=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
 let calls=0,releases=0,permission='deny',active;
 class TestRecorder{
  constructor(){active=this;this.state='inactive';this.mimeType='audio/wav';}
  start(){this.state='recording';}
  stop(){this.state='inactive';this.finished=Promise.resolve().then(()=>{this.ondataavailable({data:new Blob([])});this.ondataavailable({data:new Blob(['synthetic audio bytes'])});return this.onstop();});}
 }
 const stream={getTracks:()=>[{stop(){releases++;}}]};
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async(options)=>{
  calls++;A.equal(options.audio.echoCancellation,false);
  if(permission==='deny')throw new DOMException('Fixture denial','NotAllowedError');
  return stream;
 }}});
 window.MediaRecorder=globalThis.MediaRecorder=TestRecorder;
 try{
  await e('record').click();
  A.match(e('notice').textContent,/Microphone permission was not granted/);
  A.match(e('counts').textContent,/6 clips/);
  permission='allow';
  ctx.next=buffer(2,200,100);
  await e('record').click();
  A.equal(e('transport-status').textContent,'RECORDING');
  A.equal(e('record').getAttribute('aria-label'),'Stop recording');
  u.tick();
  const dragClip=lanes.innerHTML.match(/data-clip="([^"]+)"/)[1];
  lanes.fire('pointerdown',{
   target:{dataset:{},closest:()=>({dataset:{clip:dragClip},setPointerCapture(){A.fail('recording must block the drag');}})},
   pointerId:8,button:0,clientX:20,clientY:20,
  });
  e('import').click();
  const before=e('counts').textContent;
  e('delete').click();e('new').click();await e('save').click();
  A.equal(e('counts').textContent,before);A.equal(e('replace-dialog').open,false);
  A.equal(u.downloaded.length,0);
  u.key('Space');
  await active.finished;
  A.equal(calls,2);A.ok(releases>0);
  A.match(e('notice').textContent,/Take captured locally/);
  A.match(e('counts').textContent,/7 clips/);
  A.match(e('selection-summary').textContent,/Microphone.*2.00/);
  A.equal(e('record').getAttribute('aria-label'),'Record microphone');
  await u.capture(()=>e('save').click());
  const project=JSON.parse(await resolveObjectURL(u.downloaded[0][1]).text());
  A.equal(project.clips.find(c=>c.name.includes('Microphone')).trackId,id);
  ctx.next=buffer(1,1,100);
  await e('record').click();e('stop').click();await active.finished;
  A.match(e('notice').textContent,/Take was too short/);
  A.match(e('counts').textContent,/7 clips/);
  await e('record').click();await e('record').click();await active.finished;
  A.match(e('notice').textContent,/Take was too short/);
 }finally{
  if(active?.state==='recording'){active.stop();await active.finished;}
  if(former)Object.defineProperty(navigator,'mediaDevices',former);else delete navigator.mediaDevices;
  delete globalThis.MediaRecorder;
 }
});
test('invalid native project variants leave the open timeline intact',async()=>{
 const u=await boot(),{e}=u;await u.capture(()=>e('save').click());
 const raw=JSON.parse(await resolveObjectURL(u.downloaded[0][1]).text());
 const f=e('project-file'),before=e('counts').textContent;
 for(const [mutate,message] of [
  [p=>{p.version=2},/Trackstead v1/],
  [p=>{p.tracks=[]},/Invalid project size/],
  [p=>{p.bpm=900},/Invalid session settings/],
  [p=>{p.tracks[1].id=p.tracks[0].id},/Invalid track/],
  [p=>{p.sources[0].wav='not base64!'},/Invalid audio source/],
  [p=>{p.clips[0].trackId='absent'},/Invalid clip/],
  [p=>{p.clips[0].start=299.99},/Invalid clip/],
 ]){
  const changed=structuredClone(raw);mutate(changed);
  const text=JSON.stringify(changed);f.files=[{size:text.length,text:async()=>text}];
  await f.fire('change');
  A.match(e('notice').textContent,message);
  A.equal(e('counts').textContent,before);
 }
});
test('empty history and the split boundary do not edit the timeline, and the track cap is enforced',async()=>{
 const u=await boot(),{e}=u;
 e('undo').click();e('redo').click();
 e('split').click();A.match(e('notice').textContent,/inside the selected clip/);
 A.match(e('counts').textContent,/4 tracks.*6 clips/);
 for(let i=0;i<8;i++)e('add').click();
 A.match(e('counts').textContent,/12 tracks.*6 clips/);
 e('add').click();A.match(e('counts').textContent,/12 tracks.*6 clips/);
});
test('a playback failure or canceled resume never starts the transport',async()=>{
 const u=await boot(),{e,ctx}=u;
 ctx.resume=async()=>{throw new Error('Fixture audio unavailable')};
 await e('play').click();
 A.match(e('notice').textContent,/Playback unavailable/);
 A.equal(ctx.notes.length,0);
 let permit;
 ctx.resume=()=>new Promise(resolve=>{permit=resolve;});
 const pending=e('play').click();
 e('stop').click();
 permit();
 await pending;
 A.equal(e('transport-status').textContent,'STOPPED');
 A.equal(ctx.notes.length,0);
});
test('unsnapped lane drops transfer a clip and warn before unsaved navigation',async()=>{
 const u=await boot(),{e}=u,lanes=e('lanes');
 let prevented=0;
 const unload=()=>u.unload({preventDefault(){prevented++}});
 unload();A.equal(prevented,0);
 const [from,to]=new Set([...lanes.innerHTML.matchAll(/data-track="([^"]+)"/g)].map(m=>m[1]));
 const clip=lanes.innerHTML.match(/data-clip="([^"]+)"/)[1];
 const dest={dataset:{track:to},getBoundingClientRect:()=>({left:0,top:110,bottom:180})};
 u.laneBoxes.push(dest);
 lanes.fire('click',{clientX:96,target:{closest:s=>s==='.lane-body'?dest:null}});
 A.match(e('time').textContent,/00:01.875/);
 e('snap').click();
 const clipEl={dataset:{clip},style:{},classList:{add(){}},setPointerCapture(){}};
 lanes.fire('pointerdown',{target:{dataset:{},closest:()=>clipEl},button:0,clientX:40,clientY:20,pointerId:1});
 lanes.fire('pointermove',{clientX:48,clientY:100});lanes.fire('pointermove',{clientX:51,clientY:140});lanes.fire('pointerup');
 A.ok(Math.abs(Number.parseFloat(clipEl.style.left)-11)<.05);
 unload();A.equal(prevented,1);
 await u.capture(()=>e('save').click());
 const data=JSON.parse(await resolveObjectURL(u.downloaded[0][1]).text());
 A.notEqual(from,to);A.equal(data.clips.find(c=>c.id===clip).trackId,to);
 unload();A.equal(prevented,1);
});
test('a loud mix warns about clipping, and failed export leaves project usable',async()=>{
 const u=await boot(),{e}=u;
 globalThis.OfflineAudioContext=class extends AudioContext{
  constructor(...args){super();this.out=buffer(2,16,44100);}
  async startRendering(){this.out.getChannelData(0)[0]=1.1;return this.out;}
 };
 await u.capture(()=>e('export').click());
 A.match(e('notice').textContent,/Clipping detected/);
 globalThis.OfflineAudioContext.prototype.startRendering=async()=>{throw new Error('Fixture render failure');};
 await e('export').click();
 A.match(e('notice').textContent,/Export failed.*Fixture render failure/);
 A.equal(u.downloaded.length,1);
 A.match(e('counts').textContent,/6 clips/);
});
after(()=>fs.writeFileSync('stage/ui.json',JSON.stringify(globalThis.__coverage__??{})));

test('fresh projects, canceled file pickers, and empty timelines remain usable',async()=>{
 const u=await boot(),{e}=u;
 const project=e('project-file');project.files=[];await project.fire('change');
 const before=e('selection-summary').textContent;
 e('new').click();e('cancel-replace').click();A.equal(e('selection-summary').textContent,before);
 e('new').click();e('confirm-replace').click();
 for(const button of ['split','duplicate','delete'])A.equal(e(button).disabled,true);
 for(const key of ['s','d','Delete'])u.key(key);
 u.key('z',{ctrlKey:true});u.key('z',{ctrlKey:true,shiftKey:true});
 A.match(e('counts').textContent,/0 clips/);
 e('session-name').value='!!!';e('session-name').fire('change');
 await u.capture(()=>e('save').click());
 const [name,url]=u.downloaded[0];A.equal(name,'Trackstead.trackstead');
 const raw=await resolveObjectURL(url).text();
 project.files=[{size:81*1024*1024,text:async()=>A.fail('oversized project read')}];await project.fire('change');
 A.match(e('notice').textContent,/80 MB/);
 project.files=[{size:raw.length,text:async()=>raw}];await project.fire('change');
 A.match(e('notice').textContent,/Project opened/);
 A.match(e('counts').textContent,/0 clips/);
});

test('keyboard timeline navigation, trim guard cases, and pause preserve the session',async()=>{
 const u=await boot(),{e,ctx}=u, lanes=e('lanes');
 const initial=e('time').textContent;
 e('ruler').fire('keydown',{key:'Tab',preventDefault(){A.fail('Tab should not seek');}});
 A.equal(e('time').textContent,initial);
 e('ruler').fire('keydown',{key:'ArrowRight'});A.notEqual(e('time').textContent,initial);
 e('ruler').fire('keydown',{key:'ArrowLeft'});A.equal(e('time').textContent,initial);
 lanes.fire('click');lanes.fire('pointermove',{clientX:100,clientY:20});lanes.fire('pointerup');
 await e('play').click();ctx.currentTime=1;u.tick();
 e('split').click();A.match(e('counts').textContent,/7 clips/);
 e('home').click();A.equal(e('time').textContent,initial);
 e('ruler').fire('click',{clientX:480*48});
 await e('play').click();u.tick();A.equal(e('time').textContent,initial);
 await e('play').click();A.equal(e('transport-status').textContent,'STOPPED');
});

test('import and open enforce decoded audio constraints without changing the open timeline',async()=>{
 const u=await boot(),{e,ctx}=u;
 const audio=e('audio-file'),project=e('project-file');
 const importFile=async()=>{audio.files=[{name:'Sample.wav',size:44,arrayBuffer:async()=>new ArrayBuffer(44)}];await audio.fire('change');};
 const size=e('counts').textContent;
 e('ruler').fire('click',{clientX:298*48});ctx.next=buffer(1,400,100);
 await importFile();A.match(e('notice').textContent,/beyond the 5 minute/);A.equal(e('counts').textContent,size);
 e('home').click();
 await u.capture(()=>e('save').click());
 const original=JSON.parse(await resolveObjectURL(u.downloaded[0][1]).text());
 async function open(raw){
  const text=JSON.stringify(raw);project.files=[{size:text.length,text:async()=>text}];await project.fire('change');
 }
 ctx.next=buffer(1,1300,10);await open(original);A.match(e('notice').textContent,/memory limits/);
 ctx.next=buffer(3,200,10);await open(original);A.match(e('notice').textContent,/memory limits/);
 ctx.next=buffer(2,1200,10);
 const crowded=structuredClone(original);
 crowded.sources=Array.from({length:5},(_,i)=>({...crowded.sources[0],id:'take'+i}));
 crowded.clips.forEach(c=>{c.sourceId='take0';});
 await open(crowded);A.match(e('notice').textContent,/memory limits/);
 crowded.sources.pop();await open(crowded);A.match(e('notice').textContent,/Project opened/);
 ctx.next=buffer(1,200,100);
 await importFile();A.match(e('notice').textContent,/Session memory limit/);
 ctx.next=buffer(1,2000,100);
 const packed=structuredClone(original);
 packed.clips=Array.from({length:120},(_,i)=>({...packed.clips[0],id:'clip'+i}));
 await open(packed);A.match(e('counts').textContent,/120 clips/);
 await importFile();A.match(e('notice').textContent,/120 clip limit/);
 e('duplicate').click();A.match(e('notice').textContent,/session limit/);
 e('ruler').fire('click',{clientX:240});e('split').click();A.match(e('notice').textContent,/120 clips/);
});

test('while awaiting a local decode, input handlers cannot interrupt the pending import',async()=>{
 const u=await boot(),{e,ctx}=u,lanes=e('lanes');
 let decode, called=0;
 ctx.decodeAudioData=()=>new Promise(resolve=>{decode=resolve;called++;});
 const file=e('audio-file');file.onclick=()=>{called+=100;};
 e('import').click();A.equal(called,100);
 file.files=[{name:'Loading.wav',size:44,arrayBuffer:async()=>new ArrayBuffer(44)}];
 const pending=file.fire('change');await Promise.resolve();
 A.equal(typeof decode,'function');
 const initial=e('time').textContent;const count=e('counts').textContent;
 e('import').click();const duplicateImport=file.fire('change');await duplicateImport;
 await e('record').click();await e('play').click();
 e('home').click();e('ruler').fire('keydown',{key:'ArrowRight'});u.key('z',{ctrlKey:true});
 e('new').click();
 e('lanes').fire('click',{target:{closest:()=>({dataset:{action:'arm'}})}});
 await e('export').click();await e('save').click();
 A.equal(called,101);A.equal(e('time').textContent,initial);A.equal(e('counts').textContent,count);
 A.equal(e('replace-dialog').open,false);A.deepEqual(u.downloaded,[]);
 decode(buffer(1,200,100));await pending;
 A.match(e('counts').textContent,/7 clips/);
});

test('checkpoint history is bounded and repairs selection when an added track is undone',async()=>{
 const u=await boot(),{e}=u;
 u.tick();A.equal(e('transport-status').textContent,'');
 const existing=e('lanes').innerHTML.match(/data-track="([^"]+)"/)[1];
 const arm=id=>e('lanes').fire('click',{target:{closest:()=>({dataset:{id,action:'arm'}})}});
 arm(existing);

 e('session-name').value='Renamed';e('session-name').fire('change');
 const selected=e('selection-summary').textContent;
 u.key('z',{ctrlKey:true});A.equal(e('selection-summary').textContent,selected);
 A.match(e('lanes').innerHTML,/aria-label="Arm Soft rhythm for recording" aria-pressed="true"/);
 e('add').click();await u.capture(()=>e('save').click());
 const snap=JSON.parse(await resolveObjectURL(u.downloaded[0][1]).text());
 const added=snap.tracks.at(-1).id;
 e('lanes').fire('click',{target:{closest:()=>({dataset:{action:'arm',id:added}})}});
 e('undo').click();
 A.match(e('counts').textContent,/4 tracks/);
 await e('record').click();A.match(e('notice').textContent,/Arm a track/);
 for(let i=0;i<62;i++){e('session-name').value='Revision '+i;e('session-name').fire('change');}
 for(let i=0;i<60;i++)e('undo').click();
 A.equal(e('session-name').value,'Revision 1');A.equal(e('undo').disabled,true);
});

test('recording at the session limit does not request a microphone',async()=>{
 const u=await boot(),{e}=u, lanes=e('lanes');
 const id=lanes.innerHTML.match(/data-track="([^"]+)"/)[1];
 lanes.fire('click',{target:{closest:s=>s==='[data-action]'?{dataset:{id,action:'arm'}}:null}});
 const previous=Object.getOwnPropertyDescriptor(navigator,'mediaDevices');
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>A.fail('session limit must precede permission request')}});
 window.MediaRecorder=class {};
 try{
  e('ruler').fire('click',{clientX:310*48});
  await e('record').click();
  A.match(e('notice').textContent,/Session limit reached/);
  A.match(e('counts').textContent,/6 clips/);
 }finally{
  if(previous)Object.defineProperty(navigator,'mediaDevices',previous);else delete navigator.mediaDevices;
 }
});

test('keyboard playback and a failed loop restart give useful transport feedback',async()=>{
 const u=await boot(),{e,ctx}=u;
 u.key(' ',{code:'Space'});
 await new Promise(resolve=>setImmediate(resolve));
 A.equal(e('transport-status').textContent,'PLAYING');
 e('loop').click();
 ctx.resume=async()=>{throw new Error('Audio device became unavailable');};
 ctx.currentTime=60;u.tick();
 await new Promise(resolve=>setImmediate(resolve));
 A.match(e('notice').textContent,/Audio device became unavailable/);
 e('stop').click();
 A.equal(e('transport-status').textContent,'STOPPED');
});
