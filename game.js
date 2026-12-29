(() => {
  "use strict";
  const MAX = 200, MILESTONE = 50, KEY = "egg-hatch-v1", PENALTY_MS=10000;
  // Temporary feature-test mode. The complete 122-question production pool is preserved.
  const TEST_MODE=true;
  const TEST_ITEM={q:"ㅇㅇ",a:"ㅇㅇ",ex:"",aliases:[],joke:true};
  const items = window.EGG_QUESTIONS;
  const byId = new Map(items.map(q => [q.id, q]));
  const quizItem=id=>TEST_MODE?TEST_ITEM:byId.get(id);
  const $ = id => document.getElementById(id);
  const canvas = $("eggCanvas"), ctx = canvas.getContext("2d");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shuffle = arr => {
    const a = [...arr];
    for (let i=a.length-1;i>0;i--) {const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  };
  const clean = () => ({version:3,count:0,solved:[],pending:null,hatched:false,reward:null,roundIds:[],deck:shuffle(items.map(q=>q.id)),sound:true,vibration:true});
  function valid(s) {
    if (!s || s.version!==3 || !Number.isInteger(s.count) || s.count<0 || s.count>MAX ||
      !Array.isArray(s.solved) || !Array.isArray(s.deck) || !Array.isArray(s.roundIds) || !s.roundIds.every(id=>byId.has(id)) || new Set(s.roundIds).size!==s.roundIds.length || !s.deck.every(id=>byId.has(id)) ||
      new Set(s.deck).size!==s.deck.length || typeof s.sound!=="boolean" || typeof s.vibration!=="boolean" ||
      typeof s.hatched!=="boolean" || !s.solved.every((n,i)=>n===(i+1)*MILESTONE) ||
      s.solved.length>4) return false;
    const complete=Math.floor(s.count/MILESTONE);
    if (s.pending) {
      const p=s.pending,q=byId.get(p.id);
      if (!q || s.count!==p.at || p.at%MILESTONE || s.solved.length!==complete-1 ||
        !Number.isInteger(p.attempts) || p.attempts<0 ||
        !Number.isSafeInteger(p.penaltyUntil) || p.penaltyUntil<0 || (p.penaltyUntil>0&&p.answered) ||
        typeof p.answered!=="boolean" || s.hatched) return false;
    } else if (s.solved.length!==complete) return false;
    if (s.hatched !== (s.count===MAX && !s.pending)) return false;
    if (s.hatched && !byId.has(s.reward)) return false;
    return true;
  }
  // Older v1.0 saves can be continued, including an in-progress multiple-choice quiz.
  function migrate(s){
    if(!s||![1,2].includes(s.version))return s;
    const p=s.pending;
    return {...s,version:3,pending:p?{id:p.id,at:p.at,attempts:s.version===1?(Array.isArray(p.wrong)?p.wrong.length:0):(Number.isInteger(p.attempts)?p.attempts:0),answered:p.answered===true,penaltyUntil:0}:null};
  }
  let state;
  try {const s=migrate(JSON.parse(localStorage.getItem(KEY)));state=valid(s)?s:clean();} catch {state=clean();}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{/* private storage unavailable */}}
  function drawId(predicate=()=>true) {
    const eligible=id=>!state.roundIds.includes(id)&&predicate(byId.get(id));
    if(!state.deck.some(eligible)) {
      const leftovers=state.deck;
      const used=items.map(q=>q.id).filter(id=>!leftovers.includes(id)&&!state.roundIds.includes(id));
      state.deck=[...leftovers,...shuffle(used)];
    }
    const at=state.deck.findIndex(eligible);
    if(at<0)throw new Error("선택 가능한 문제가 없습니다.");
    const id=state.deck.splice(at,1)[0];state.roundIds.push(id);return id;
  }
  // Compare whole answers; allow formatting variants and curated equivalent answers.
  function normalizeAnswer(value) {
    return String(value??"").normalize("NFKC").toLowerCase()
      .replace(/[\s\u200b-\u200d\ufeff.,?!…·•~:;「」『』"“”'‘’()\[\]{}]/gu,"");
  }
  function userForms(value){
    const normalized=normalizeAnswer(value), forms=new Set([normalized]);
    if(normalized.startsWith("정답은"))forms.add(normalized.slice(3));
    for(const f of [...forms]) {
      for(const suffix of ["입니다","이에요","예요","이요","이랍니다","요"]) {
        if(f.endsWith(suffix)&&f.length>suffix.length)forms.add(f.slice(0,-suffix.length));
      }
    }
    return forms;
  }
  function correctAnswer(value,q){
    const allowed=new Set([q.a,...(q.aliases||[])].map(normalizeAnswer));
    const number=q.a.match(/^(\d+)(개|명|일|등|글자)?$/);
    if(number){
      const n=Number(number[1]),unit=number[2]||"",native=["영","한","두","세","네","다섯","여섯","일곱","여덟","아홉","열"],sino=["영","일","이","삼","사","오","육","칠","팔","구","십"];
      for(const v of [number[1],native[n],sino[n]])if(v){allowed.add(v);allowed.add(v+unit);}
    }
    return [...userForms(value)].some(f=>f&&allowed.has(f));
  }
  function makeQuiz() {
    const id=drawId();
    state.pending={id,at:state.count,attempts:0,answered:false,penaltyUntil:0};
  }
  // Original, vector-like 2D artwork, drawn locally on canvas.
  const crackPaths=[
    [[168,301],[194,319],[180,350],[217,373]],
    [[194,319],[220,306],[236,319]],
    [[180,350],[159,366],[165,393]],
    [[400,177],[376,207],[387,236],[360,253]],
    [[376,207],[348,194],[332,211]],
    [[387,236],[418,252],[407,279]],
    [[217,373],[240,408],[217,438]],
    [[240,408],[269,391],[284,402]],
    [[360,253],[337,291],[349,317],[318,343]],
    [[337,291],[308,278],[290,295]],
    [[318,343],[335,371],[318,404]],
    [[335,371],[373,363],[385,383]],
    [[318,404],[291,431],[309,462]],
    [[217,438],[246,471],[232,503]],
    [[309,462],[343,486],[332,516]],
    [[343,486],[390,473],[407,495]],
    [[232,503],[267,533],[255,564]],
    [[407,495],[425,530],[402,558]],
    [[332,516],[296,550],[316,579]],
    [[255,564],[281,585],[316,579],[350,599],[402,558]]
  ];
  function eggShape() {
    ctx.beginPath();ctx.moveTo(300,39);ctx.bezierCurveTo(218,39,151,153,116,275);ctx.bezierCurveTo(59,477,129,624,300,638);ctx.bezierCurveTo(471,624,541,477,484,275);ctx.bezierCurveTo(449,153,382,39,300,39);ctx.closePath();
  }
  function ellipse(x,y,rx,ry,fill,stroke,w=4,rotation=0){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke();}
  }
  function line(points,color,width){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();}
  function drawEgg() {
    ctx.clearRect(0,0,600,700);
    if(state.hatched){drawChick();return;}
    ctx.save();
    eggShape();ctx.fillStyle="#e4b980";ctx.fill();ctx.strokeStyle="#ab7549";ctx.lineWidth=6;ctx.stroke();ctx.clip();
    const base=ctx.createLinearGradient(125,105,480,600);base.addColorStop(0,"#fffdf5");base.addColorStop(.45,"#fff1d6");base.addColorStop(.85,"#f5d3a4");base.addColorStop(1,"#e8b87c");ctx.fillStyle=base;ctx.fillRect(70,30,470,620);
    const glow=ctx.createRadialGradient(215,195,20,215,195,245);glow.addColorStop(0,"#ffffff");glow.addColorStop(.43,"#fffdf0bb");glow.addColorStop(1,"#fffdf000");ctx.fillStyle=glow;ctx.fillRect(80,30,440,620);
    ctx.globalAlpha=.76;ctx.beginPath();ctx.moveTo(223,119);ctx.bezierCurveTo(178,163,156,214,147,258);ctx.strokeStyle="#fffef8";ctx.lineWidth=16;ctx.lineCap="round";ctx.stroke();
    const speckles=[[172,286,1.8],[232,227,2],[358,126,2],[421,311,2.4],[455,365,1.5],[133,406,1.8],[192,466,2],[377,437,1.7],[264,598,1.7],[359,606,2.1],[409,545,1.5],[299,171,1.6],[254,339,1.5],[441,424,1.4],[192,538,1.3]];
    for(const [x,y,r] of speckles) ellipse(x,y,r,r,"#d7b78e");
    ctx.globalAlpha=1;
    const n=Math.floor(state.count/10);
    for(let i=0;i<n;i++){
      const p=crackPaths[i];
      line(p.map(([x,y])=>[x+2,y+3]),"#fffdf0b8",7);
      line(p,"#986746",4.8);
      line(p,"#754d34",2.4);
    }
    ctx.restore();
  }
  function shell(points, fill) {
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.lineJoin="round";ctx.strokeStyle="#ac794c";ctx.lineWidth=5;ctx.stroke();
  }
  let chickPose={lift:0,bounce:0,excited:false},chickFrame=null;
  function chickWing(side,lift){
    ctx.save();ctx.translate(side===-1?177:423,426);ctx.scale(side===-1?1:-1,1);ctx.rotate(lift);
    const g=ctx.createLinearGradient(-85,-35,15,95);g.addColorStop(0,"#ffeb91");g.addColorStop(1,"#ffc34f");
    ctx.beginPath();ctx.moveTo(9,-9);ctx.bezierCurveTo(-21,-34,-52,-12,-76,15);ctx.bezierCurveTo(-98,41,-78,62,-53,59);ctx.bezierCurveTo(-43,80,-10,76,10,47);ctx.bezierCurveTo(23,29,23,5,9,-9);ctx.closePath();
    ctx.fillStyle=g;ctx.fill();ctx.strokeStyle="#c28b35";ctx.lineWidth=4.5;ctx.lineJoin="round";ctx.stroke();
    ctx.beginPath();ctx.moveTo(-49,21);ctx.quadraticCurveTo(-38,36,-19,39);ctx.strokeStyle="#e3a845";ctx.lineCap="round";ctx.lineWidth=3;ctx.stroke();ctx.restore();
  }
  function drawChick(){
    const {lift,bounce,excited}=chickPose;
    ctx.save();
    // Soft little nest shadow and separate fragments, kept well inside the canvas.
    ellipse(300,619,162,23,"#ae8d5429");
    shell([[100,554],[127,522],[148,543],[174,527],[187,557],[148,597],[110,586]],"#fff2d8");
    shell([[430,551],[451,518],[476,540],[505,526],[512,573],[473,600]],"#ffebcb");
    ctx.save();ctx.translate(0,-bounce);
    const body=ctx.createLinearGradient(168,350,446,610);body.addColorStop(0,"#fff6ad");body.addColorStop(.62,"#ffdb69");body.addColorStop(1,"#f6b446");
    const head=ctx.createLinearGradient(156,127,442,421);head.addColorStop(0,"#fff9bf");head.addColorStop(.47,"#ffe479");head.addColorStop(1,"#ffcb54");
    const edge="#c28a35";
    // Small plump body; independently rotating, scalloped wings.
    ellipse(300,468,141,131,body,edge,4.8);
    chickWing(-1,lift);chickWing(1,lift);
    ellipse(300,276,177,169,head,edge,4.8);
    // Soft feather tuft.
    ctx.beginPath();ctx.moveTo(265,126);ctx.bezierCurveTo(235,115,219,92,234,79);ctx.bezierCurveTo(255,67,278,90,289,107);ctx.bezierCurveTo(287,71,306,53,323,66);ctx.bezierCurveTo(339,80,325,102,321,111);ctx.bezierCurveTo(348,88,366,96,365,112);ctx.bezierCurveTo(362,128,343,141,329,144);ctx.closePath();ctx.fillStyle="#ffe280";ctx.fill();ctx.strokeStyle=edge;ctx.lineWidth=4;ctx.lineJoin="round";ctx.stroke();
    // Head sheen and gentle blush, with big glossy eyes.
    ctx.beginPath();ctx.moveTo(170,232);ctx.quadraticCurveTo(190,167,252,150);ctx.strokeStyle="#fff9ce";ctx.lineCap="round";ctx.lineWidth=13;ctx.stroke();
    const blushL=ctx.createRadialGradient(201,319,2,201,319,34);blushL.addColorStop(0,"#f59c87");blushL.addColorStop(1,"#f59c8700");
    const blushR=ctx.createRadialGradient(399,319,2,399,319,34);blushR.addColorStop(0,"#f59c87");blushR.addColorStop(1,"#f59c8700");
    ellipse(201,319,31,19,blushL);ellipse(399,319,31,19,blushR);
    if(excited&&lift>1.05){
      ctx.beginPath();ctx.moveTo(222,268);ctx.quadraticCurveTo(245,245,267,268);ctx.moveTo(333,268);ctx.quadraticCurveTo(355,245,378,268);ctx.strokeStyle="#60402a";ctx.lineWidth=7;ctx.lineCap="round";ctx.stroke();
    }else{
      for(const x of [244,356]) {
        ellipse(x,268,22,29,"#5a3929");ellipse(x-6,258,8,10,"#fffef4");ellipse(x+7,279,4,5,"#fff8dc");
      }
    }
    // Tiny happy open beak while flapping.
    ctx.beginPath();ctx.moveTo(273,318);ctx.quadraticCurveTo(300,298,327,318);ctx.quadraticCurveTo(300,excited?350:337,273,318);ctx.closePath();ctx.fillStyle="#ef9b38";ctx.fill();ctx.strokeStyle="#b7782d";ctx.lineWidth=3;ctx.stroke();
    if(excited){ctx.beginPath();ctx.moveTo(284,325);ctx.quadraticCurveTo(300,342,316,325);ctx.quadraticCurveTo(300,332,284,325);ctx.fillStyle="#984b2d";ctx.fill();}
    else line([[282,318],[300,323],[318,318]],"#b7782d",2);
    ctx.restore();
    // A shallow, rounded shell cradle leaves the chick's face and wings fully visible.
    const g=ctx.createLinearGradient(160,509,445,632);g.addColorStop(0,"#fffbed");g.addColorStop(.48,"#fff0d5");g.addColorStop(1,"#eec48d");
    shell([[162,518],[193,540],[219,520],[253,545],[283,523],[313,547],[344,521],[375,541],[437,518],[431,565],[408,603],[370,622],[300,635],[236,622],[193,603],[169,566]],g);
    line([[190,567],[211,594],[245,607]],"#fffbed",7);
    ctx.restore();
  }
  function stopChick(){
    if(chickFrame!==null&&typeof cancelAnimationFrame==="function")cancelAnimationFrame(chickFrame);
    chickFrame=null;chickPose={lift:0,bounce:0,excited:false};
  }
  function flapChick(){
    if(!state.hatched||state.pending||!$("installOverlay").hidden)return;
    stopChick();playChirp();
    const duration=650,start=performance.now();
    function step(){
      if(!state.hatched){stopChick();return;}
      const elapsed=performance.now()-start,t=Math.min(1,elapsed/duration);
      if(t>=1){stopChick();drawEgg();return;}
      // Three smooth symmetric wing beats and a restrained little bounce.
      const envelope=Math.sin(Math.PI*t),wave=(1-Math.cos(6*Math.PI*t))/2;
      chickPose={lift:1.38*wave*envelope+.20*envelope,bounce:(reduced?2:11)*wave*envelope,excited:true};
      drawEgg();chickFrame=requestAnimationFrame(step);
    }
    chickPose={lift:.25,bounce:0,excited:true};drawEgg();chickFrame=requestAnimationFrame(step);
  }
  // One close-mic ASMR-style mechanical key down/return sample (PCM16, 24kHz).
  const KEYBOARD_SAMPLE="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9P/w/+7/5f/i/97/6f/u//D/+//9/wIACgAMABEAEwAVABgAJAAvADYAPwBAAEMARgBGAD8AOwA0AC8AJwAkACcAKAAqACcAIgAdAB8AIQAeACYAJQAfABYAFwARABIAGQAaACMAKwA2AEAAPgA+ADsANgAvACAAGwAVABUAEQAMAAcAAgADAPz/8//q/9r/0f/L/8n/w/+9/7n/uf+6/7//wv/L/9P/2f/b/9//2//W/9n/2//d/93/2v/a/9L/zP/K/83/zP/J/8n/wP+7/7X/s/+t/6r/pv+o/7L/s/+4/7z/u/+7/7r/vv/D/8P/y//N/9T/2v/i/+r/9P8AAAgADAAOABMAEwARAA8ACAAGAAYABgAGAAcABAABAAEAAQABAAQABAAIAAYAAwABAPv/9P/w//L/9P/7/wAACAARABQAFwAbACEAJAAmACQAHwAfAB4AGwAYABUADwAMAAcABAABAP//+//4//T/7f/n/97/0v/L/8j/yP/O/9f/3P/j/+j/7f/w//P/+P/8////AAAAAAAAAwAFAAYACAAJAAgACAAIAAcABQADAPv/8v/s/+T/4P/b/9z/2//d/93/3v/h/+P/5P/k/+b/5P/m/+n/7v/y//f//v8DAAoADQAQABMAFgAYABgAFwAVABEADQAKAAoACgALAA0ADAAKAAoACAAGAAUAAQAAAAAA/v/9//3//f/8//z//f/9////AAAEAAcACAAIAAkACQALAA0ADQANAAwADgANAA0ADwAPABAADgANAAoACAAGAAUABAACAAAA/v/+//z//P/6//n/+v/5//r/+f/5//n/+P/5//r/+//7//z//v8AAAIABAAFAAcABwAJAAkACQAIAAYABQAEAAMAAwADAAIAAgACAAEAAQAAAAEAAAD+//3//f/8//z//P/9//7///8AAAEAAwAEAAUABQAGAAYABgAFAAYABgAGAAYABgAGAAYABgAFAAUABQAEAAQAAwADAAIAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  // A single baby-chick peep, PCM16 mono 24kHz.
  const CHICK_SAMPLE="AAAAAAEAAQACAAIAAgACAAIAAgAEAAMAAgAFAAYABQAFAAUABQAGAAMABgAHAAcACQAJAAkABwAGAAQACAAKAAgABwAFAAcABQAHAAYABgAIAAYACAAJAAYACQAJABMACgAHAAUAAgAFAA0AEQARABQACwAMAAkADAAGAAwAEAAUABsAGAAKAAYABwAHAAoADgAaABMACwALAAcABwAHABAADAAQABkAGgAIAAgA//8IABIAEgASABIAEwAOAAkAEwAOAA4ACQAYABgAEwAOAAQADgAOABgAEwATAA4AEwAJAA4AEwAYABgACQAOAP//CQAOAA4ADgAJAA4AEwAdABMAGAAOAA4ADgATABMADgATABgADgAOABgAEwAOAAkAHQAiAB0AGAAJAAkACQAJAAkAEwAYAA4ABAAJAAQACQAEAP//+v8JAAkAEwAJAAkA+v/6////CQAYAA4ABAAJAA4ACQD6//r/BAAJAAkADgAEAP////8EAPr/////////DgAJAP/////6//r/+v///wQABAD/////BAD////////6//r/BAAJAA4ACQAEAAQABAD//wkA//8EAAQACQAJAPr/+v/6//r/9f/////////6//D/6//1////8P/r/+v/5v/1//X/+v/r/+v/9f/r//D/6//r//X/9f/1//D/9f/6//X/8P/w//D/9f/6///////6/+v/8P/w/+v/+v/6///////1//r/+v/6//X/+v8EAAkABAAEAP/////6////BAD//wQADgAEAPr/+v/6////CQD///r/9f/6////CQAOAAkABAD1////BAAJAAQA+v8TABgACQAEAPr///8OAAkA//////r/BAAYAAkA8P/c//D/IgAdAPD/3P/w/x0AEwDr/9b/4f8JAB0AEwDw/8f/6/8OACIA+v+k/73/JwA2AAQAn/+L//r/QABGAJr//f6k/84AugBE/6P+wv8fAXgAK//4/tz/vwAsAK7/hv+f/w4ABABLADYAlf9J/67/jADsACcAnv63/hoB1AE2APf9qP4zAfgBWgCm/cb+KQFiAr3/KP07AI8CSwAy/e7+wwPHAl37T/yGA7AEBABD++P9igLwA78AAP3c/AUBkgTsAEH9av2TAbICYv+J/tb/dAHW/4n+lgAKAQ4ALv7z/pkCPQGI/X792QFyA6n/Svw5/twDzQNh/tn6DgD9BcICI/3b+zMBBgU0Asb+X/3L/pYDVQQJANz8PP25AwYF+v/m/JL9UwJGBBsCKP2q/PsAAAQ7AxD+6vuf/xUFyAMF/fP6CgGQBnsCXvzw/C4BIwQMAtn9cP5zAOMBXQIsABX+8/55Ae8C5wAP/Wb+ewKUAj0BIf+ZAgALd//78t351AjFHZQJCuVw6esD5SU4Fhbm9+Ec/+QkBSC27GbbJvhgIDcjEvXW3JPztBhWHQD6NuSP9FwT2xcP/fXqTvg3DgYPyPzS9boElgqh/aDyOf6kFNoPvPQc5275ZxeeFx/6/+N48uYU0xxY/9fgfesnEQogdAQJ4fzlFAulHyQItOTW40MFwx+TDxjrOOK+/KkbthYi8tDic/mAF2UWuvYt6Dr4WBDfEwj87+2V+DkM8A3p94TwUwKbEcQHCu9s8QgNiRYJAKXkOPAaFgogcP7T2snoNhgoKhkE4NU64BYXSjAgCbnWf9u1DoovEBMA3rvUZwI5Lxwb0+Sc0yz5syW6HJn029z269sQ3yGoDMnhDdkGBfcqQRni5O/RT/wcKRci6u0RzhfxLSfnKk30j8pr6XElly7w+IvLkuWBIjQvHPyJzfvkcx/6KW/9ddQY5IUXsSdgBGHbbuRDE70l+AgG36Tgxw3BKFUOs9yR3a8RQC0QCITUaeHkGj0uGAAq0cvmjB8rLDb8edBT6tMjcyro9k/P5e1mKDMrvfFSym7vUywMKB7s+stS9FktdiWL6qLNZveiLqki1+dWzYj2KC7pJH/pn8uh9lAxNSW75e3JgvnoNZolDuElx+v8mjeIIDXcyMu6Bxw3MhI/1ebZYBYyMTwEZtQX5xMfpClt9YrR5vWnKyohSePSz8wGQza2Fm/XqdWeE4o2nAum0DLaPxsjNa8De84l3+4dHzLAAZLQleB+GbgsUART1UDdRhJCLlYLZ9UP17EPizNjEfTVxNN5C8IzXxVw2GjSfQeaMxsaDNyJzQIC6jZvIELbY8ggAsQ7ACAC1XLIXgqAPe8XgdK+z3wNPDjnFRHVbM55Cxo5SxXw0m/QUQ9kOLkRytCD0I8TRzyRDoTKPNORH549FQEowg/e4iqIOBTzF71c6XE6dDXy3ke4bfzqRDkoNdIPu7MGU0geIwfHrbmhFfZTyhaXtAbDyS0nUDr4ibEB4jg5Xzj96Y/APfMcNxwp0N+RyGEF4zgNFC3TBtvnHCEwAfczzTv1+y0GHU7cNtY3Ffs0wf4gxwnr3i6SJzHkw8udAQU1oBgl1b7P9BOpOgoI+cda2pAiVzbw+ITG8eTJKvMyy/BDwBDpMDcpMpnfJbkS/IFIbCUnyDnAAhcvS44MNLzo0LYro0TG9/C6FuMZNXA5HOqvuu3vLT81MJHWEr3nB5VIGBzKxmXJZx7mRTkCfL3y3rUxkDdJ6uDAgfUEOwonDdncyIQMqD3fD3DKWdmBIhQ4AfeUx9HtIi1NKN7l1c0w/2U1axq21I3Q+BZ4O14DA8SM5KwugTBs5h3FU//SN4kdwtV7zm0RJzsiCkjKGN3LJCw06fdnx1HsTy30KNLnbcst/TwxDB653eLPZwlWNW0RmtJl12AZFjYRAkDI2uJyKYgxgO0xxdL1iTLfIYrfnc16BfAzYhfN1sDQ+g0IN6ARa83Z0G4fB0Ef/l25nt8UOJU3weL2ul78Iz9tIs3PWsVXE6VFnAsuv5nVeC2pOlLtib+68s030yMF3gvK5AXZNUIWSNE30wAZSjee/lbJwOX7JjUsee9qyQj1oDRPH5TYe86RFYU2UwLryzrn2yUlJe3sCtel+c8gxRkr8ZnYTPrXKcoZg94t1wMRTTLoBCDR4+UBJDAsRe4HzhH7iTIVGnvY79WEFqU03gEry2vpBSeAKJjpys26/RszChlQ01DTPholNiz5Kcbl7YovAiUh4GPLTgnANZsOXMq+2cIlQza96qa+cfvqPZYY28ex0P8lMDoc7k7AqvVNOVocjNMnz8cXjTiHAF7IOeZzKqUta+mWyOv8aznGGlHQ79HaHZ08LPxSw4joRTTFLsHfJsRgCNBA3xOgyCfWUSRTOojz+8GN71A4cyaU2ADJAxHsO3gH58WS4VMsMDAE6KfGbP8FNakXG9Xf1CcVWTeRAwHKpuGnK+Av7eh4xaj+HDo5GmbRxdDjGW88ZABSwxbm+jPGL33ddcOEBZhAsBUNy1rTlSLuOY32EMPL7Z0y2CoN4GjIPAQmOm4VFND01a0acDmk/3DGPeUhMJMyQuKewMgDF0G5GIrHd9I8I5082/RywWrzYTatIfjbvs9EDSkyqAyP1XbfAxsnLWX6hM3X7gsrPSTx5FrT3gTYLWIQbNx6288SXjB3BgbROuNfI3QuiO/JzGX6YTKJHSDc9dIJDtw3gwvuzdjdhyacMTfvS8k39sEvQiBQ4YfP2QTcN6kUTNATzw4cFEMs/OS1reYqRKMvFc32vrMUPkf0Cbi9Etl9Leg83eu1u831KUBlJ2DQWsU9FqhEZwmJv1HbeTG4OtPoQ7nO+XtEQiQQyrbJLB99Qon+YL/d5CQyeDT+5hbAFvtOQZIgK8v0ynIi3UI6+JW9ifC/OHYo+NtpzNkLQTihDhzSPdsQHYU2Hv30x1fpmDLDLXjhmcMQBRJBmBa4x2bUfCn9PH7v172K9FA70CTQ1NTJkxb3P40Ed8Fn40wuGTHd6PPGt/ttN6cdyNJFz1oV2DvDAx/GZ+PKLnUyCeRIw6UDvj5nF8DJf9RzI9k8o/ThvW7vmzsZJ9fS+8i9F3I+AwNrw4zkdzAlL8HiwsQQBYE+XBPyyfDZNSmgNDPsZcZ0+kU32BxK1hPTGxotOM/9IMd26ioviSvg42jIrwM1OjcVbM7F1PsfNTrC+MLA6OyqN58pJtn8yaURoDtEBvbImOLDJgoucu7TzAf4Ni2zHlfiTtLpBfE0/hML0cLVWx1iOqT4Z8Av7Tg5nCfW1dLIdxFVO1kKI8ni2tAkLTga8Ea+7fOYPDAlvNEFyXIUqz8OB2jER97YLW03K+o4v577Yz43IDHP6c1vGcg+DwTCwPXgJDKANlff+7crBqJKpBe/t47NvjciQmHbG7IRCbNIAROrwuLT+ybGOZ/xAL/B8Ig8zydB09XDCBStRBYJ671T3KIyQTjq40i8kP+4QeQau8mgz5khqjvw+DzCZOuVM58pY+DdxWYFWzyMFRjMydNmISk5yfZwxo3vcS+NIPzlMNLz/mQttxqI3m/QYwr2NOcOhc5m2KQi0zgj9s+/wOzNN1UqXtkaw4wOOECrDubEGNYKJ706//XdvrnrsjYzKyXcX8VLC348URIizyLW9B5GOIP9W8Jt54o2MjEM3wm+CQdVRq4X48Lkzawn30Cb9eG65udcOXUyst9gu8L7dENyIq7LTcOPF7JH+wrLvJ/V4C+qPp/qOrZb80hEvSzk0Xq8SwsNSMIX378+x5kock/w+PupZOGrSYA9gtOLr6gFH1GMH+K+ZsPmIk9MsQF1tf7Y2zaIP+PldLQ89jtJdiyeymq7jhZLULEPCLPHzpw4rUtL6L2oJvG6UOgxTsRPs58bUVhgC2OsL9EUP2FHVuUxsCr0OEPQK7fY0751BV1E0xzPybjLNyCZPXL8g8Jz6PAzITBZ5FPEngKMOzgWG9HG2D8eADUD/IHL4O3WLHsotOfMziIDTTLdFTnYO93sGDUwQgEZ0EboKCMELTPznsou8+UzsS4w3Gy57ghpUAQc/7Yqw8MtylFR+jOqyN2vQolDd+BPrLHzk0r1M3vOA7N7CWBRgyCRvkPA8R/BTlsIB7kT1hkurz6A9IrA8Oo6MyUv7eXHx1z+LTimHIjXadOZELgzXQnN1orj4RQFJzUGVODQ4mMNBihmDOXjDOOHB3seog9+9krrwPPZBMASWg6G8UfiEftwIUId6em20IL5GS54H7He6MkSA8k72hq6zBHHWBerRhIKK70B0SooJURF/D24/thEM91CYfC7sZfhiz4wQbnkH66677tKJDkT0x+uoAAbUpEtNMevs/kMXFXpJKa+07d9GCRYxRmGtmS+FSS1V6QNr7BaxYosgVbMBhiwo8qwMShUkQBXrsfOPzNsS7/53rRH154vM0eYAQO9utNJJcJETgkswXPMDhzwRasSjsYnyIYUpkYtHMnMfMEMCaNE6iXH1ai8IPvUPzgyR+ITt0XuOkEtP8DlGq6q5ypEmEPM44OqRugDRYM/QORLt9HtGzZvNdTzl8J53vko7T/xAPG+uNJ9IzJGgg6Zw3bHrxgaSn4ZpsXTvmAPak1pI87FYrYVDFVQFSSVxPS5SRD3TToelMdXw7gQVUIcFErPetR0EhkqbAIm5yn+2hO+/ODmfAOSI8QOjeHI3cwJlyqtE7LfItZ8BrUxvhvZ3jrOuAKjNjIgottqxlj/djokJKzbNMMP/Zo6nymf4La/VfYaOT0u2+NWvx3y7DQ6MBXp4MCI7z01IjTL6d2+r+4RNkkzIerXwSXt9C/hMMTvs8QJ6PIuoDds9HvADuQULoA23vOrwtbmyytQMdvx6caj7bgsqSx57y/Kze6PKIspC/DJzD/xWSmSJy3vhc6v8o4rLSpl7FbGx/GdNdsvT+QwvcrzHjykMHjhjrzh9YU9vDKa43m7f/BAO8E2CehYuejo6jbsOzbyjrzK3pcqSz8MArrCTND5GqBC9BNQzBvHEAjbOm8gDN/Wx0X1Ni3CLBn2i8up4PQadjOEDN7XgtMoBP8wySPk6dLIPu1HK3YzM/ojyTzh2B+JMh8FetQf20YLZitUGBrpwtXw9fwj0yYF+gfV9uTfFuosQQur2mbYogi2LrQYJuOj0Tb8mCvhIsbtetGq7hQgJik2AJ/V497nEfstQwy12g7aKwYOJhoWte/d3QLxSxJCHWAIUu0h55/4eA4EFfEKvPsN7qzsfP/kFvcZ4gD25I3lzwSDILkYtPXC3P/qEBNSKKQNUd5s1WcCQTE3Iw/ldsdl8+MxrzDp8DPG1uaAJfMywwOC04vZ0g3EMT4aX+HuzTX4Vi4TLVbz7sbX4Akj1jqxCBjMls8+EMo8cR4O2uLF0fvlNkAtJ+ufxNDpGiu7NWz7G8eP3OoeaThQC2jSFdQ0DDE0yBs44v7O+vg4KzInBfNh0W7rFh6TK0UDgNgi3SENSSxRFjvkPdRF+X0mQiTu97nWHOdbErYnzg4r53bc9fjmG94gNAKm4djh7wKUIaEcC/cy2vrnqhHaKIAQp+VZ2RP5Kh6SIHf/4eD25N8F+R6mFRz1xOGA7cEMxBwEDk3wduO285kQ7xplCM/so+b2+WASwBYIAz7t3+nN/LkREhTvAvLvqeob+zkTfRjCAs3nF+cnAxAdFxSi8+fhFPYNFOUX3Py+527y1A/xFS7+pOdb81sPJRf9/p3p9O32B48X+Qx98sPnfvZZEYoXCAO36ZDq7gEzFpkQm/lm6TbyUQjwFLQKpfUz7Ob12QhZEU8Ky/cu7N3yngklF2ALsvBt5zb5axOzFzgBDOp57PcEVha1DkT4K+7j9o4IUxBtBtT2ZfNG/WUIMwgkAdz8N/2g/FH6nP2fBssMugT59G3uG/tdDX4SyAMM8ejsDfzwDasSVAN28crsBf1GDrYPOwDe867xAvtuBz0PLgg/+BjrzPT2CqYVoAfZ86PtZfrzCDILLQTm/9H7pvbf9wICXQ3fDPr/svAe71f+xRJ0Evz9Nutf778ESxUdDiH18uhn+FYPrxFn/2HwtvMZBEsO2QhI9+HuVfmQDbASmwBk63vt8wGwFcIQdPpp6HfuSAWkFywRBvfe5W7vdAhKGOcOsvcR6jjwYARoFMgR4/3v7YbuEv92ENQSIwQE8tvtmviwC4IVVArp8HPoqPdnECQWmgYj75rnJvgSFJQaHAM96TDnPv4EFd8WxQF37vHr8/oSDWUSVwVZ9ZL2wgKECJ//a/fU/TsK5AyYAXPyre3X/NQPIBOHBy73aeu670oDARbXFGMDQ+3U5Wr2wxF3G6sOsvQ25H3rxAf9HakXmPpu5OXmkP/PGdoatgHX54joO/w0EIIVkguN9pfouu96BWMU9xIRAmbwrurh+AALOxEAC0P+5PBa7zz9ZQu6DqIIgPtn7eTwIQavEQAITft09nX37v7bCUsLcv+q9ff2y/6OBQMKaQfj/ZPzY/X9/jEHFw06DWb+gOpc6X/+/hOFF7YI+fRB6APuiQHnEWAW1Atu+Tbrn+qZ+1QRrRq6C0/1TOwu80v9oAfODpEKoAA7/Iv4HvML904J3BQdCtn2TvFQ+U7/TQUSDTsKRflo7g75AQzHDT0B//ia+K/5IgDxCu4M9AL09FnukfnYDmMUOQLu8P/1YgLNAxf/8v0KBDQJ+AWo9/3s+PcaD5kTiQEu8yP2M/5l/Yn6zAKpDZsK9fzM8d/wAP3mDdoMVf1N+/UGwwN18EruhgPIFFsPlgDv9Gvww/UTAK0JABL0EIb/Pu1g7Bz4HwFCD/QaXw4X8UPm6/UfBWcG5AhfDo8Jl/2s83rwvPTcA7ASexCWAAj1LvfL/qv9avrHAtUMtQfH+P3zlPvaBeUJLwKd9wL4ngJDCbwFK/8i+Zj3Gf2sAR8BYwOHCuUJz/pP7kX1PQiqEf0I5fsH+Fb6CPxJ//wEHAbJAAH+9f+WAHX+2f1O/07/RP/sANsCJQLf/hT9jf1X/j//ggA9AagCmwOdAZH8jPmS/fsDmQU+Ah/+e/sD/Aj/xQElAioCmAFh/uD73v04AZgBpQDR/4cAKQGE/uX7Df9GBM0Dd//w/CP9mP4KAcwCYAEk/iP9+P7TAIQB5wAh/0P+VQBiAoIAl/0A/WH+PQHNA0UD8P/j+pH5rf7RAhYCSwB9AKUAQ/5S+/n7bwEVBWwCUP2K+/L9hwDYAAkAkQAzAScAcP4u/hMAFgKEAVj/Df+Q/6j+Nf+rADYAXf9n/2z/Jv8C/6j+t/7r/woBZAA1/8H+kP8YAPD/4f/1/+H/lf8w/3z/yQAfARz/UP1I/hMA2ACMADEALACz//j++P76/0YAi/8S/+b/2AA7AAj/qP5J/73/uP/1/0AASwDC/wj/5P5E/wkAVQD6/xf/k/4N/wQASwDW/3z/3P8iAIb/Jv/r//EAeAAc/5P+pP/EAG4AP/+3/ob/cwBaALj/U/+V/9b/DgAOANb/d/+B/9b/BADR/3f/Ov9J/67///8JAK7/cv98/9H/GAAJAOb/s/+a/4H/qf/6//X/vf9n/2L/mv/6//r/Yv/f/mz/jADiAOH/sv7G/gQA0wA7AAj/2v7c/6UAHQAI/9X+uP99AIcA+v9s/0n/rv8OACcA5v+a/5//rv+k/67/1v/W/7P/wv8iACcAd/8N/8L/tQClAIv/vP5n/9MAFQGz/3r+F/+rABoBCQDp/kT/eADJAAQAU/+f/ywAMQDw//D/NgA2AML/P/+B/18AyQBAAGL/Yv8OAJEAbgDm/4H/n/8sAFUA+v+k/8f/IgATANH/n/+a/+v/XwCMACIAcv81/67/ggC6ACIAbP9d/wQAggBVAL3/gf/h/1oASwDR/5D/qf///zYANgDr/6n/4f8nACIA8P/1/x0ADgDM/73/9f8TAOH/qf/R/x0ALADm/5//vf8YADYA9f+4/8z/EwAxAAQAx//C//D/BAD6/8z/0f8EADEAEwC9/6n/8P87ABMAuP+z/wQARgAdANH/uP/6/x0ABADc/9H/+v8sAB0A0f+k/8z/HQBaACcAx/+L/7j/EwBAABgAx/+f/7j/9f8YAA4A1v+p/73/CQA7AB0A0f+a/67/BABLADsA3P+a/67/+v8iAAQAs/+f/8z/GAAsAOv/mv+L//D/UABLAOv/pP+k//X/QAAxAOv/rv/M/xgAOwAJAMz/x/8EADsAIgDh/9H/DgBLACwA6//c////IgAJAOb/4f///x0AIgATAAQA8P/w////GAAiAAQA4f/R//X/MQAxAPr/vf/W/ycAWgAxANb/s/8EAFoASwDr/7j/4f8nAFAAIgDr/+b/EwAnABMA8P/w/xMAIgAEAPX/DgAiAB0ACQD6//r/DgAxADEACQDW/+H/GAA7ACcA///1/xMALAAdABgAJwBAADsADgDw//r/IgBQAEYACQDW/9z/IgBGADYA+v/c////JwA7AB0A+v/m//X/IgBGACwA8P/R/w4AWgBfACIA0f/c/yIAVQA7AAkA//8dACcAHQAYABgAEwATABgAIgAiABgAEwATACIAIgAJAOv/9f8nAEAANgAJAPX/DgA2AFAAHQDw/+v/HQBLADsACQDr/wkAOwBGAB0A5v/w/ycAUAAxAPX/3P///zYAOwAiAPr/9f8dADEAJwAOAAQADgAEAP//GABAADYACQDm//D/MQBLACcA9f/6/x0AMQAYAPr/BAAiADYAIgD///r/HQAxACwADgDw/wQAEwATABgAGAAnABgACQD6/w4ALAAiAAQA8P8EAB0AIgATAP////8OAB0AGAATAA4AHQAiACIAGAAJAAkAIgAsAB0ACQD//x0ALAAiABMACQAJAB0AHQATAP//BAAYACIAGAAOABMAGAAYAAkABAAOABgAGAATABMADgD///X/BAAnACwADgDr//D/EwAxAB0A8P/m//r/IgAnABgACQDr/+b/+v8dACwAHQDw/9b/+v82AEAADgDc/+H/HQBGACwA+v/c//X/MQBLACwA9f/m////MQA7AA4A6//w/x0AOwAnAP//8P8JABgAHQAdABgA///w////HQAiACIABADr//r/IgA7AB0A+v/6/xgALAATAPX///8nADEAIgAOAAkAJwAnACIACQAEABMAHQAnACIAHQATAAQACQAxAEQAMAAOAAQAIQA0ADQAFwD6/w0AJQA3ABsABAAEABYAKAAtABYACAAVACMAIgAZABkAGQAiABUADAAUAB0AJQAYAAMADAAYACAAGAALAAsAFwAnACMACwAHAB4AKgAmAAcA+/8WACwAJAD7/+3/CgA2ADIACgDx//z/JgA0ACIA/P/1/w0AJAAkABAA/P8DABMAIAAWAAYABgAMAB4AIQAVAAgABQARABcAFwAaAA4AAgD9/wsAHgAhABAA//8CABIAHwAaAA0A//8HABQAHgATAAkACQAMAA4ACwALAAkAEAAQAA0ADwANAA8ADwAPAA4ADAAKAA4AEgASABEACwAJAAkADQAUABIADAAHAAcAEQAUABIACgALAA4ADgALAAsADAANAA8ACgAKABEAEAAMAAgACAAOABAADQAHAAYACQAKAAoABgAHAA0ACwAFAAIABwAKAAoABwAEAAYACgAJAAQAAQAEAAgACgAIAAMAAgADAAYABgAEAAEAAgAEAAYABAACAAEAAgADAAQAAwACAAIAAQABAAEAAQABAAEAAAAAAAAA";
  let actx=null,clickBuffer=null,chickBuffer=null,shakeAnim=null,installPrompt=null;
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  function getAudio(){
    if(!AudioCtx)return null;
    if(actx)return actx;
    actx=new AudioCtx({latencyHint:"interactive"});
    function decodePCM(encoded){
      const bytes=atob(encoded),n=bytes.length/2,buffer=actx.createBuffer(1,n,24000),data=buffer.getChannelData(0);
      for(let i=0;i<n;i++){
        const value=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);
        data[i]=(value>=32768?value-65536:value)/32768;
      }
      return buffer;
    }
    clickBuffer=decodePCM(KEYBOARD_SAMPLE);
    chickBuffer=decodePCM(CHICK_SAMPLE);
    return actx;
  }
  function tickSound(){
    if(!state.sound)return;
    try{
      const ac=getAudio();if(!ac)return;if(ac.state==="suspended")ac.resume().catch(()=>{});
      const source=ac.createBufferSource(),g=ac.createGain();
      source.buffer=clickBuffer;
      source.playbackRate.value=1;g.gain.value=.78;
      source.connect(g).connect(ac.destination);source.start();
      source.onended=()=>{source.disconnect();g.disconnect();};
    }catch{}
  }
  function playChirp(){
    if(!state.sound)return;
    try{
      const ac=getAudio();if(!ac||!chickBuffer)return;
      if(ac.state==="suspended")ac.resume().catch(()=>{});
      const source=ac.createBufferSource(),gain=ac.createGain();source.buffer=chickBuffer;
      source.playbackRate.value=1;gain.gain.value=.74;
      source.connect(gain).connect(ac.destination);source.start();
      source.onended=()=>{source.disconnect();gain.disconnect();};
    }catch{}
  }
  function haptic(){if(state.vibration&&typeof navigator.vibrate==="function"){try{navigator.vibrate(14);}catch{}}}
  function particle(){
    if(reduced)return;
    const el=document.createElement("span");el.className="particle";el.textContent="+1";
    el.style.setProperty("--x",(Math.random()<.5?-1:1)*(65+Math.random()*45)+"px");el.style.setProperty("--y",(-20-Math.random()*70)+"px");
    $("effects").append(el);setTimeout(()=>el.remove(),620);
  }
  function shake(){
    const egg=$("eggButton");if(shakeAnim)shakeAnim.cancel();
    if(egg.animate){
      const frames=reduced?[{transform:"scale(1)"},{transform:"scale(.98)"},{transform:"scale(1)"}]:[{transform:"rotate(0) translateX(0) scale(1)"},{transform:"rotate(-4deg) translateX(-5px) scale(.99)"},{transform:"rotate(4deg) translateX(5px) scale(1.012)"},{transform:"rotate(-1.8deg) translateX(-2px)"},{transform:"rotate(0) translateX(0) scale(1)"}];
      shakeAnim=egg.animate(frames,{duration:230,easing:"ease-out"});
    }
  }
  function confetti(){
    if(reduced)return;
    const colors=["#f7c448","#e7a064","#8bac66","#f08085","#84b4bf","#ffe59c"];
    for(let i=0;i<36;i++){const el=document.createElement("i"),a=Math.PI*2*i/36,dist=95+Math.random()*120;
      el.className="confetti";el.style.setProperty("--cx",Math.cos(a)*dist+"px");el.style.setProperty("--cy",(Math.sin(a)*dist+120)+"px");el.style.setProperty("--spin",(Math.random()*720-360)+"deg");el.style.setProperty("--color",colors[i%colors.length]);$("effects").append(el);setTimeout(()=>el.remove(),1350);}
  }
  const icons={
    soundOn:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9c2 2 2 4 0 6m3-9c4 3 4 9 0 12"/></svg>',
    soundOff:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4zM16 9l5 6m0-6-5 6"/></svg>',
    vibrationOn:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="18" rx="2"/><path d="m5 5-2 3 2 4-2 4 2 3m14-14 2 3-2 4 2 4-2 3"/></svg>',
    vibrationOff:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="18" rx="2"/><path d="M3 20 21 4"/></svg>'
  };
  function renderSettings(){
    for(const [id,enabled,icon,label] of [["sound",state.sound,"sound","소리"],["vibration",state.vibration,"vibration","진동"]]){
      const b=$(id);b.innerHTML=icons[icon+(enabled?"On":"Off")];b.setAttribute("aria-pressed",String(enabled));b.setAttribute("aria-label",label+(enabled?" 끄기":" 켜기"));
    }
  }
  function render(){
    $("count").textContent=state.count;$("fill").style.width=state.count/MAX*100+"%";$("progress").setAttribute("aria-valuenow",state.count);
    $("game").classList.toggle("hatched",state.hatched);
    $("stageTitle").textContent=state.hatched?"부화 성공!":state.count===0?"두드리면 깨어나요!":state.count<50?"조금씩 깨어나고 있어요":state.count<100?"껍데기에 금이 갔어요":state.count<150?"부화가 가까워지고 있어요":"곧 병아리를 만나요!";
    $("stageHint").textContent=state.hatched?"병아리를 터치해 보세요!":"화면 아무 곳이나 터치해 보세요.";
    $("eggButton").disabled=false;
    $("eggButton").setAttribute("aria-label",state.hatched?"병아리 터치하기":"계란 두드리기");
    $("reward").hidden=!state.hatched;
    if(state.hatched){const q=quizItem(state.reward);$("rewardQ").textContent=q.q;$("rewardA").textContent=q.a;$("rewardExplain").textContent=q.ex;}
    renderSettings();drawEgg();
  }
  let penaltyTimer=null,lastSeconds=null;
  function clearPenaltyTimer(){
    if(penaltyTimer!==null){clearTimeout(penaltyTimer);penaltyTimer=null;}
  }
  function updatePenalty(){
    clearPenaltyTimer();
    const p=state.pending;if(!p||!p.penaltyUntil)return;
    const left=Math.max(0,p.penaltyUntil-Date.now());
    if(left<=0){
      // Only this deadline handler can release an incorrectly answered quiz.
      p.penaltyUntil=0;p.answered=true;save();closeQuiz();return;
    }
    const sec=Math.ceil(left/1000);
    if(sec!==lastSeconds){$("penaltySeconds").textContent=String(sec);lastSeconds=sec;}
    $("penaltyFill").style.width=Math.min(100,left/PENALTY_MS*100)+"%";
    penaltyTimer=setTimeout(updatePenalty,Math.max(1,Math.min(200,left,left-(sec-1)*1000)));
  }
  function showQuiz(){
    const p=state.pending;if(!p)return;
    // Resume immediately when a correct answer was saved in an earlier version.
    if(p.answered&&!p.penaltyUntil){closeQuiz();return;}
    const q=quizItem(p.id),overlay=$("quizOverlay"),input=$("answerInput");
    const opening=overlay.hidden;
    if(opening){overlay.hidden=false;document.body.style.overflow="hidden";$("game").inert=true;input.value="";}
    $("quizLevel").textContent=p.at+"회 달성 · "+p.at/MILESTONE+"/4";
    $("quizTitle").textContent=p.at===MAX?"마지막 부화 퀴즈":"넌센스 퀴즈";
    $("question").textContent=q.q;
    const locked=!!p.penaltyUntil;
    $("quizForm").hidden=locked;$("quizForm").inert=locked;
    $("penaltyPanel").hidden=!locked;
    overlay.classList.toggle("penalty-locked",locked);
    const feedback=$("feedback");feedback.className="";
    feedback.textContent="정답을 직접 입력하고 제출해 주세요.";
    input.disabled=locked;
    input.setAttribute("aria-invalid","false");
    $("answerSubmit").hidden=locked;$("answerSubmit").disabled=locked;
    if(locked){
      input.blur?.();$("penaltyAnswer").textContent=q.a;
      lastSeconds=null;updatePenalty();return;
    }
    requestAnimationFrame(()=>{if(!overlay.hidden&&state.pending===p&&!p.penaltyUntil){
      input.focus({preventScroll:true});
    }});
  }
  function answerQuiz(answer){
    const p=state.pending;if(!p||p.answered||p.penaltyUntil)return;
    const input=$("answerInput"),feedback=$("feedback");
    if(!normalizeAnswer(answer)){
      feedback.textContent="답안을 입력해 주세요.";feedback.className="bad";
      input.setAttribute("aria-invalid","true");input.focus({preventScroll:true});return;
    }
    const q=quizItem(p.id);
    if(correctAnswer(answer,q)){
      p.answered=true;save();input.blur?.();closeQuiz();return;
    }
    p.attempts++;p.penaltyUntil=Date.now()+PENALTY_MS;save();showQuiz();
  }
  let composing=false;
  $("answerInput").addEventListener("compositionstart",()=>{composing=true;});
  $("answerInput").addEventListener("compositionend",()=>{composing=false;});
  $("answerInput").addEventListener("keydown",e=>{
    if(e.key==="Enter"&&(e.isComposing||composing||e.keyCode===229))e.preventDefault();
  });
  $("quizForm").addEventListener("submit",e=>{
    e.preventDefault();if(!composing)answerQuiz($("answerInput").value);
  });
  function closeQuiz(){
    const p=state.pending;if(!p?.answered||p.penaltyUntil)return;
    clearPenaltyTimer();$("quizOverlay").classList.toggle("penalty-locked",false);$("quizForm").inert=false;
    state.solved.push(p.at);state.pending=null;
    if(p.at===MAX){
      state.hatched=true;state.reward=drawId(q=>q.joke && q.id!==p.id);save();
    }
    $("quizOverlay").hidden=true;$("game").inert=false;document.body.style.overflow="";
    save();render();
    if(state.hatched){confetti();$("eggButton").animate?.([{transform:"scale(.75)",opacity:.4},{transform:"scale(1.05)",opacity:1},{transform:"scale(1)"}],{duration:420,easing:"ease-out"});$("restart").focus({preventScroll:true});}
    else $("eggButton").focus({preventScroll:true});
  }
  function tap(){
    if(state.pending||!$("installOverlay").hidden)return;
    if(state.hatched){flapChick();return;}
    if(state.count>=MAX)return;
    state.count++;tickSound();haptic();shake();particle();
    if(state.count%MILESTONE===0)makeQuiz();
    save();render();if(state.pending)showQuiz();
  }
  $("sound").addEventListener("click",()=>{if(state.pending)return;state.sound=!state.sound;save();renderSettings();if(state.sound)(state.hatched?playChirp():tickSound());});
  $("vibration").addEventListener("click",()=>{if(state.pending)return;state.vibration=!state.vibration;save();renderSettings();if(state.vibration)haptic();});
  $("restart").addEventListener("click",()=>{
    if(state.pending)return;stopChick();
    const {deck,sound,vibration}=state;state=clean();state.deck=deck;state.sound=sound;state.vibration=vibration;save();$("effects").replaceChildren();render();$("eggButton").focus({preventScroll:true});
  });
  document.addEventListener("click",e=>{
    if(e.target.closest(".overlay")||e.target.closest("button:not(#eggButton)")||!$("quizOverlay").hidden||!$("installOverlay").hidden)return;
    tap();
  });
  document.addEventListener("keydown",e=>{
    if(state.pending?.penaltyUntil){e.preventDefault();return;}
    if((e.key===" "||e.key==="Enter")&&!e.repeat&&!e.target.closest("button,input,textarea,select")&&$("quizOverlay").hidden&&$("installOverlay").hidden){e.preventDefault();tap();}
    if(e.key==="Tab"&&(!$("quizOverlay").hidden||!$("installOverlay").hidden)){
      const modal=!$("quizOverlay").hidden?$("quizOverlay"):$("installOverlay");
      const buttons=[...modal.querySelectorAll("button:not(:disabled):not([hidden]),input:not(:disabled):not([hidden])")];
      if(!buttons.length)return;
      if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}
      else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
    }
  });
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;});
  window.addEventListener("appinstalled",()=>{installPrompt=null;});
  $("install").addEventListener("click",async()=>{
    if(state.pending)return;
    if(installPrompt){try{await installPrompt.prompt();await installPrompt.userChoice;}catch{}installPrompt=null;return;}
    $("installOverlay").hidden=false;$("game").inert=true;document.body.style.overflow="hidden";if(location.protocol==="file:"||window.EGG_STANDALONE)$("installText").textContent="이 파일은 단일 HTML 실행용입니다. PWA 설치는 ZIP을 HTTPS 웹 서버에 배포한 다음 진행해 주세요.";
    $("closeInstall").focus();
  });
  $("closeInstall").addEventListener("click",()=>{if(state.pending)return;$("installOverlay").hidden=true;$("game").inert=false;document.body.style.overflow="";$("install").focus();});
  // Don't request the service worker from the standalone HTML file.
  const offline=$("offlineStatus");
  if(location.protocol==="file:"||window.EGG_STANDALONE){offline.textContent="단일 HTML · 오프라인 실행";}
  else if("serviceWorker" in navigator && window.isSecureContext){
    navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready).then(()=>{offline.textContent="오프라인 준비 완료";}).catch(()=>{offline.textContent="오프라인 저장 실패 · 설치 주소 확인";});
  }else{offline.textContent="PWA 설치·저장에는 HTTPS 필요";}
  document.addEventListener("visibilitychange",()=>{if(state.pending?.penaltyUntil)updatePenalty();});
  save();render();if(state.pending)showQuiz();
})();
