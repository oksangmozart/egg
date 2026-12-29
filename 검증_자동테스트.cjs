const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path=require('node:path');
const root=__dirname;
const Q=fs.readFileSync(path.join(root,'questions.js'),'utf8'),G=fs.readFileSync(path.join(root,'game.js'),'utf8');
const storage=new Map();
let clock=1700000000000;
function newApp(opts={}){
  let strokes=0,starts=0,vibrations=0,focus=null,decoded=[],played=[],playedRates=[],rotations=[];
  let taskID=0;const tasks=new Map();
  function schedule(cb,ms=0){const id=++taskID;tasks.set(id,{at:clock+Math.max(0,ms),cb});return id;}
  function advance(ms){const end=clock+ms;for(;;){const due=[...tasks].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!due)break;const [id,v]=due;tasks.delete(id);clock=v.at;v.cb();}clock=end;}
  const globalListeners={};
  const gradient={addColorStop(){}};
  const mockedCtx=new Proxy({stroke(){strokes++},rotate(a){rotations.push(a)},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,clearRect(){strokes=0;rotations=[]}}, {get(t,k){return k in t?t[k]:()=>{}},set(t,k,v){t[k]=v;return true}});
  const ctx=opts.canvas?opts.canvas.getContext("2d"):mockedCtx;
  class El {
    constructor(id,tag='div'){this.id=id;this.tagName=tag.toUpperCase();this.children=[];this.style={setProperty(k,v){this[k]=v;}};this.attrs={};this.listeners={};this.disabled=false;this.hidden=['quizOverlay','installOverlay','reward','quizContinue','penaltyPanel'].includes(id);this.className='';this.textContent='';this.value='';this.classList={add:(x)=>{this.className+=' '+x},toggle:(x,b)=>{if(b)this.className+=' '+x}}}
    addEventListener(event,cb){(this.listeners[event]??=[]).push(cb)}
    append(...c){for(const e of c){e.parentElement=this;this.children.push(e)}}
    replaceChildren(){this.children=[]}
    remove(){}
    setAttribute(k,v){this.attrs[k]=v}
    focus(){focus=this}
    blur(){if(focus===this)focus=null}
    select(){this.selected=true}
    dispatch(ev){const e={target:this,preventDefault(){this.prevented=true},...ev};for(const cb of this.listeners[ev.type]||[])cb(e);return e;}
    getContext(){return ctx}
    animate(){return {cancel(){}}}
    closest(s){
      if(s==='.overlay')return this.id==='quizOverlay'||this.id==='installOverlay'||this.parentElement?.closest(s)||null;
      if(s==='button:not(#eggButton)')return this.tagName==='BUTTON'&&this.id!=='eggButton'?this:this.parentElement?.closest(s)||null;
      if(s==='button,input,textarea,select')return this.tagName==='BUTTON'?this:null;
      return null;
    }
    querySelector(s){return this.children.find(x=>x.tagName==='BUTTON'&&!x.disabled)||null}
    click(){if(this.disabled)return;const e={target:this};for(const cb of this.listeners.click||[])cb(e);for(const cb of globalListeners.click||[])cb(e)}
  }
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),els=new Map();
  for(const m of html.matchAll(/<(\w+)\b[^>]*?\bid="([^"]+)"[^>]*>/g))els.set(m[2],new El(m[2],m[1]));
  const doc={body:new El('body','body'),getElementById:id=>els.get(id),createElement:tag=>new El('',tag),addEventListener:(ev,cb)=>(globalListeners[ev]??=[]).push(cb),get activeElement(){return focus}};
  els.get('quizForm').parentElement=els.get('quizOverlay');
  els.get('answerInput').parentElement=els.get('quizForm');
  els.get('answerSubmit').parentElement=els.get('quizForm');
  els.get('closeInstall').parentElement=els.get('installOverlay');
  class AudioContext{
    constructor(){this.state='running';this.sampleRate=22050;this.destination={}}
    createBuffer(ch,n,sr){const data=new Float32Array(n);decoded.push({ch,sr,data});return {getChannelData:()=>data,data}}
    createBufferSource(){return {playbackRate:{},connect(){return this},start(){starts++;played.push(this.buffer);playedRates.push(this.playbackRate.value)},disconnect(){}}}
    createGain(){return {gain:{},connect(){return this},disconnect(){}}}
  }
  const env={console,atob,document:doc,location:{protocol:'file:'},navigator:{vibrate(){vibrations++;return true}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},matchMedia:()=>({matches:false}),AudioContext,requestAnimationFrame:f=>schedule(()=>f(clock),16),cancelAnimationFrame:id=>tasks.delete(id),setTimeout:schedule,clearTimeout:id=>tasks.delete(id),Date:class extends Date{static now(){return clock}},performance:{now:()=>clock},addEventListener(){},isSecureContext:false};
  env.window=env;
  vm.createContext(env);vm.runInContext(Q,env);vm.runInContext(opts.production?G.replace("const TEST_MODE=true","const TEST_MODE=false"):G,env);
  return {els,env,stat:()=>({strokes,starts,vibrations,decoded,played,playedRates,rotations}),advance,state:()=>JSON.parse(storage.get('egg-hatch-v1')),click:id=>els.get(id).click(),forceClick(id){els.get(id).dispatch({type:'click'})},submit(value){els.get('answerInput').value=value;els.get('quizForm').dispatch({type:'submit'})},outside(){const e={target:new El('blank','div')};globalListeners.click.forEach(cb=>cb(e));}};
}

let app=newApp();
assert.equal(app.state().count,0);assert.equal(app.els.get('count').textContent,0);
app.outside();assert.equal(app.state().count,1);assert.equal(app.stat().starts,1);assert.equal(app.stat().vibrations,0);
assert.equal(app.stat().strokes,2);
assert.equal(app.stat().decoded.length,2);
for(const [i,clip] of app.stat().decoded.entries()){
 assert.equal(clip.ch,1);assert.equal(clip.sr,24000);
 assert.equal(clip.data.length,i===0?4440:3984);
 assert.ok(clip.data.some(v=>Math.abs(v)>.5));assert.ok(clip.data.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
}
app.click('sound');assert.equal(app.state().sound,false);assert.equal(app.state().count,1);

app.click('eggButton');assert.equal(app.state().count,2);assert.equal(app.stat().starts,1);assert.equal(app.stat().vibrations,0);
app.click('sound');
let solved=[], ids=[];
for(let i=3;i<=200;i++){
 app.click('eggButton');
 assert.equal(app.state().count,i);
 assert.equal(app.els.get('fill').style.width,i/200*100+'%');
 assert.ok(!app.els.has('cracks'));assert.ok(!app.els.has('nextQuiz'));
 assert.equal(app.stat().strokes,2+3*Math.floor(i/10));
 if(i%50===0){
  const p=app.state().pending;ids.push(p.id);
  assert.equal(app.els.get('question').textContent,'ㅇㅇ');assert.equal(app.els.get('quizOverlay').hidden,false);
  assert.equal(p.at,i);assert.ok(!('options' in p));assert.ok(!app.els.has('choices'));
  assert.equal(app.els.get('answerSubmit').hidden,false);app.outside();assert.equal(app.state().count,i);
  app.submit('   ');assert.equal(app.state().pending.attempts,0);
  if(i===50||i===200){
   const start=clock;app.submit('오답');
   assert.equal(app.state().pending.answered,false);assert.equal(app.state().pending.attempts,1);
   assert.equal(app.state().pending.penaltyUntil,start+10000);
   assert.equal(app.els.get('penaltyAnswer').textContent,'ㅇㅇ');
   assert.equal(app.els.get('penaltySeconds').textContent,'10');
   assert.equal(app.els.get('penaltyPanel').hidden,false);
   assert.equal(app.els.get('quizForm').hidden,true);assert.equal(app.els.get('quizForm').inert,true);
   assert.equal(app.els.get('game').inert,true);
   assert.equal(app.els.get('answerInput').disabled,true);
   assert.equal(app.els.get('answerSubmit').disabled,true);
   assert.ok(!app.els.has('quizContinue'));
   const old=app.state();
   app.forceClick('sound');app.forceClick('restart');app.forceClick('install');
   app.forceClick('closeInstall');app.submit('ㅇㅇ');app.outside();
   assert.deepEqual(app.state(),old,'all controls should be blocked during penalty');
   if(i===50){
    app.advance(3000);assert.equal(app.els.get('penaltySeconds').textContent,'7');
    app=newApp();assert.equal(app.state().pending.penaltyUntil,start+10000);
    assert.equal(app.els.get('penaltySeconds').textContent,'7');
    assert.equal(app.els.get('penaltyAnswer').textContent,'ㅇㅇ');
    app.advance(6999);
   }else app.advance(9999);
   assert.ok(app.state().pending);assert.equal(app.state().hatched,false);
   assert.equal(app.els.get('penaltySeconds').textContent,'1');
   app.advance(1);
   assert.equal(app.state().pending,null);assert.equal(clock,start+10000);
  }else{
   const before=clock;
   app.submit('ㅇㅇ');
   assert.equal(app.state().pending,null);assert.equal(app.state().hatched,false);
   assert.equal(app.els.get('quizOverlay').hidden,true);assert.equal(app.state().count,i);
   assert.equal(clock,before,'correct answer must advance synchronously, no timer or second button');
   assert.ok(!app.els.has('quizContinue'));
  }
  solved.push(i);assert.deepEqual(app.state().solved,solved);assert.equal(app.els.get('quizOverlay').hidden,true);
 }
}
assert.equal(new Set(ids).size,4);assert.equal(app.state().hatched,true);
assert.equal(app.els.get('reward').hidden,false);assert.equal(app.els.get('rewardQ').textContent,'ㅇㅇ');assert.equal(app.els.get('rewardA').textContent,'ㅇㅇ');
assert.equal(app.els.get('eggButton').disabled,false);
assert.equal(new Set(app.stat().played).size,1,'all egg clicks use exactly the same buffer');
assert.ok(app.stat().playedRates.every(n=>n===1),'fixed playback speed');
assert.ok(app.env.EGG_QUESTIONS.find(q=>q.id===app.state().reward).joke);
assert.ok(!ids.includes(app.state().reward));
// Hatch tap never changes progress; one chirp and separate wing rotations.
const audioBefore=app.stat().starts,chickCount=app.state().count;
app.click('eggButton');assert.equal(app.stat().starts,audioBefore+1);assert.equal(app.state().count,chickCount);
assert.equal(app.stat().played.at(-1).data.length,3984);
assert.ok(app.stat().rotations.some(a=>a>.2));
app.advance(100);assert.ok(app.stat().rotations.some(a=>a>.15));
app.advance(600);assert.ok(app.stat().rotations.every(a=>a===0),'rest position after animation');
app.outside();assert.equal(app.stat().starts,audioBefore+2);assert.equal(app.state().count,200);
assert.equal(app.stat().played.at(-1),app.stat().played.at(-2),'single invariant chirp buffer per chick touch');
assert.ok(app.stat().playedRates.every(n=>n===1));
app.click('sound');const muted=app.stat().starts;app.click('eggButton');assert.equal(app.stat().starts,muted);app.click('sound');
if(process.env.RENDER_PREVIEW){
 const {createCanvas}=require('@napi-rs/canvas');const c=createCanvas(600,700);
 let rendered=newApp({canvas:c});
 fs.writeFileSync(path.join(root,'../chick_rest.png'),c.toBuffer('image/png'));
 rendered.click('eggButton');rendered.advance(116);
 fs.writeFileSync(path.join(root,'../chick_flap.png'),c.toBuffer('image/png'));
}
app=newApp();assert.equal(app.state().hatched,true);assert.equal(app.els.get('reward').hidden,false);
app.click('restart');assert.equal(app.state().count,0);assert.equal(app.state().hatched,false);assert.equal(app.els.get('reward').hidden,true);
assert.equal(app.state().deck.length,app.env.EGG_QUESTIONS.length-5);
assert.equal(new Set(app.env.EGG_QUESTIONS.map(x=>x.id)).size,app.env.EGG_QUESTIONS.length);
const css=fs.readFileSync(path.join(root,'style.css'),'utf8');
assert.match(css,/\.game\.hatched \.scene\{[^}]*flex:0 0 auto[^}]*overflow:hidden[^}]*contain:layout paint/);
assert.match(css,/\.game\.hatched \.egg-button\{[^}]*position:absolute[^}]*height:100%/);
assert.match(css,/\.game\.hatched \.reward\{[^}]*z-index:1/);
console.log('PASS: 200 taps, 20 visual crack stages, all checkpoints fixed ㅇㅇ/ㅇㅇ, immediate correct-answer continuation without extra button, incorrect answers, exact 10,000ms lock, no early bypass incl. refresh or control clicks, automatic continuation and hatch, hatch reward fixed, chick click/flap and one fixed keyboard sample and one single-peep sample at fixed speed per tap, unchanged progress, mute, restart, canvas containment rules.');
// Seed legacy saves and verify the temporary test mode, then the intact original pool with test mode switched off.
const all=app.env.EGG_QUESTIONS;
function seed(question,version=3,oldAnswered=false,production=false){
 const id=question.id;
 const p=version===1?{id,at:50,options:[question.a,'오답1','오답2','오답3'],wrong:['오답1'],answered:oldAnswered}:{id,at:50,attempts:0,answered:oldAnswered,...(version===3?{penaltyUntil:0}:{})};
 storage.set('egg-hatch-v1',JSON.stringify({version,count:50,solved:[],pending:p,hatched:false,reward:null,roundIds:[id],deck:all.filter(q=>q.id!==id).map(q=>q.id),sound:true,vibration:true}));
 return newApp({production});
}
const older=seed(all[0],2);assert.equal(older.state().version,3);assert.equal(older.els.get('question').textContent,'ㅇㅇ');older.submit('ㅇㅇ');assert.equal(older.state().pending,null);assert.deepEqual(older.state().solved,[50]);
const legacy=seed(all[0],1);assert.equal(legacy.state().version,3);assert.equal(legacy.state().pending.attempts,1);legacy.submit('ㅇㅇ');assert.equal(legacy.state().pending,null);
const legacyAnswered=seed(all[1],1,true);assert.equal(legacyAnswered.state().pending,null);assert.deepEqual(legacyAnswered.state().solved,[50]);
const ime=seed(all[0]);ime.els.get('answerInput').dispatch({type:'compositionstart'});ime.submit('ㅇㅇ');assert.equal(ime.state().pending.answered,false);ime.els.get('answerInput').dispatch({type:'compositionend'});ime.submit('ㅇㅇ');assert.equal(ime.state().pending,null);assert.deepEqual(ime.state().solved,[50]);
let count=0;
for(const q of all)for(const answer of [q.a,...(q.aliases||[])]){
 const t=seed(q,3,false,true);assert.equal(t.els.get('question').textContent,q.q);t.submit(answer);assert.equal(t.state().pending,null,'production answer rejected: '+q.id+' / '+answer);assert.deepEqual(t.state().solved,[50]);count++;
}
const finalId=all[3].id,roundIds=all.slice(0,4).map(q=>q.id);
storage.set('egg-hatch-v1',JSON.stringify({version:3,count:200,solved:[50,100,150],pending:{id:finalId,at:200,attempts:0,answered:false,penaltyUntil:0},hatched:false,reward:null,roundIds,deck:all.filter(q=>!roundIds.includes(q.id)).map(q=>q.id),sound:true,vibration:true}));
const finalCorrect=newApp();assert.equal(finalCorrect.state().hatched,false);const beforeFinal=clock;
finalCorrect.submit('ㅇㅇ');assert.equal(finalCorrect.state().hatched,true);assert.equal(finalCorrect.state().pending,null);assert.equal(finalCorrect.state().count,200);assert.equal(clock,beforeFinal);assert.equal(finalCorrect.els.get('reward').hidden,false);assert.equal(finalCorrect.els.get('quizOverlay').hidden,true);
console.log('PASS: correct answer at 200 hatches instantly on submit, no continue button or delay.');
console.log('PASS: v1.0/v1.1 save migrations; Korean IME guard; original '+all.length+' questions and '+(count-all.length)+' variants remain available when test mode is disabled.');
// Service worker install/fetch logic with mock Cache API (not a real browser).
(async()=>{
const handlers={}, cached=new Map();let claim=false,skip=false,installed=[];
const cache={async addAll(arr){installed=arr;for(const name of arr){assert.ok(fs.existsSync(path.join(root,name)),name);cached.set(name,{name})}},async match(req){return cached.get(typeof req==='string'?req:new URL(req.url).pathname.slice(1).replace(/^/,'./'))}};
const self={location:{origin:'https://test.local'},addEventListener:(name,cb)=>handlers[name]=cb,skipWaiting:async()=>{skip=true},clients:{claim:async()=>{claim=true}}};
const sw={self,caches:{open:async()=>cache,keys:async()=>['egg-hatch-older','egg-hatch-v1.0.0','unrelated'],delete:async()=>true},URL,fetch:async()=>{throw Error('network unavailable')}};
vm.createContext(sw);vm.runInContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),sw);
let promise;handlers.install({waitUntil:v=>promise=v});await promise;assert.equal(installed.length,8);assert.ok(skip);
handlers.activate({waitUntil:v=>promise=v});await promise;assert.ok(claim);
for (const [url,mode,expected] of [['https://test.local/','navigate','./index.html'],['https://test.local/game.js','cors','./game.js'],['https://test.local/questions.js','cors','./questions.js']]){
 handlers.fetch({request:{method:'GET',url,mode},respondWith:v=>promise=v});assert.equal((await promise).name,expected);
}
console.log('PASS: service worker mock installation precaches all 8 assets; activation; offline navigation, game script and quiz data cache hits.');
})().catch(e=>{console.error(e);process.exitCode=1});
