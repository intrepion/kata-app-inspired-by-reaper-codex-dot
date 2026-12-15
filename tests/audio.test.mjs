import test from 'node:test';import assert from 'node:assert/strict';import {AudioEngine}from '../src/audio.js';import{session,clip,track}from '../src/model.js';
function context(){const calls=[],sources=[];const param=()=>({value:0,setValueAtTime:(...v)=>calls.push(['set',...v]),linearRampToValueAtTime:(...v)=>calls.push(['ramp',...v])});const node=()=>({connect(n){return n;}});return{calls,sources,currentTime:10,destination:{},resume:async()=>{},createGain:()=>({...node(),gain:param()}),createStereoPanner:()=>({...node(),pan:param()}),createBufferSource:()=>{const n={...node(),start:(...args)=>calls.push(['start',...args]),stop:()=>calls.push(['stop'])};sources.push(n);return n;}};}
test('engine offsets a partially played clip and excludes muted tracks',()=>{const e=new AudioEngine(),ctx=context(),s=session();const t=s.tracks[0];s.clips=[clip('src',t.id,'a',10,2)];const muted=track('mute');muted.mute=true;s.tracks.push(muted);s.clips.push(clip('src',muted.id,'b',10));e.sources.set('src',{});e.schedule(ctx,s,5,{});assert.equal(ctx.sources.length,1);assert.deepEqual(ctx.calls.find(c=>c[0]==='start'),['start',10,3,7]);});
test('engine schedules future clip with offset and duration',()=>{const e=new AudioEngine(),ctx=context(),s=session();s.clips=[{...clip('src',s.tracks[0].id,'a',4,8),offset:2}];e.sources.set('src',{});e.schedule(ctx,s,3,{});assert.deepEqual(ctx.calls.find(c=>c[0]==='start'),['start',15,2,4]);});
test('stop invalidates playback waiting for audio readiness',async()=>{const e=new AudioEngine(),ctx=context();let resolve;ctx.resume=()=>new Promise(r=>resolve=r);e.ctx=ctx;const promise=e.play(session(),0);e.stop();resolve();await promise;assert.equal(e.playing,false);assert.equal(ctx.sources.length,0);});
test('repeated play allows only the most recent request',async()=>{const e=new AudioEngine(),ctx=context(),resolvers=[];ctx.resume=()=>new Promise(r=>resolvers.push(r));e.ctx=ctx;const first=e.play(session(),1),second=e.play(session(),4);resolvers[0]();resolvers[1]();await Promise.all([first,second]);assert.equal(e.anchor,4);assert.equal(e.playing,true);});

test('scheduling skips missing and expired clips but keeps the remaining source',()=>{
 const engine=new AudioEngine(),ctx=context(),state=session(),trackId=state.tracks[0].id;
 state.clips=[clip('empty',trackId,'Missing',5,8),clip('ready',trackId,'Finished',2,1),clip('ready',trackId,'Upcoming',4,9)];
 engine.sources.set('ready',{});
 engine.schedule(ctx,state,5,ctx.destination);
 assert.equal(ctx.sources.length,1);
 assert.deepEqual(ctx.calls.filter(c=>c[0]==='start'),[['start',14,0,4]]);
});
