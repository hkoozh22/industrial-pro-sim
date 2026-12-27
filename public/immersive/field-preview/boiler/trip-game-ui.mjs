import {createTripGame,READY_ITEMS,GAME_SEQUENCE} from './trip-game-core.mjs';
import {createTripSound} from './trip-game-sound.mjs';
const q=id=>document.getElementById(id);
export function createTripGameView({trainer,onInspect,onState,canInspect,onBeforeBegin,onEnd}){
 const game=createTripGame(trainer),sound=createTripSound(),dialog=q('tripGameDialog'),app=q('app');
 let tab='ops',priorPhase='idle';
 const fmt=n=>n===null?'NO DATA':n.toFixed(1)+'%';
 function text(id,t){q(id).textContent=t;}
 function drawTrend(samples){
  const svg=q('gameTrend');svg.replaceChildren();const ns='http://www.w3.org/2000/svg';
  const add=(name,attrs)=>{const x=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);svg.append(x);return x;};
  for(const y of [20,65,110,155,200])add('line',{x1:28,x2:460,y1:y,y2:y,stroke:'#55757a','stroke-width':.8});
  if(!samples.length)return;
  const lo=samples[0].time,hi=Math.max(lo+1,samples.at(-1).time),x=s=>28+(s.time-lo)/(hi-lo)*432,y=v=>200-v*1.8;
  const path=(key)=>{let d='',start=true;for(const s of samples){if(s[key]===null){start=true;continue;}d+=(start?'M':'L')+x(s).toFixed(1)+' '+y(s[key]).toFixed(1)+' ';start=false;}return d;};
  for(const [k,c] of [['source','#6be1ba'],['pv','#69aef9']]){const d=path(k);if(d)add('path',{d,fill:'none',stroke:c,'stroke-width':2.5,'stroke-linecap':'round'});}
  for(const s of samples.filter(s=>s.pv===null))add('circle',{cx:x(s),cy:207,r:2.7,fill:'#ffc16a'});
 }
 function render(){
  const s=game.state();sound.setRunning(s.running);const a=sound.state();
  app.dataset.gamePhase=s.phase;app.dataset.gameActive=String(s.active);app.dataset.gameRunning=String(s.running);app.dataset.gameAudio=String(a.playing);app.dataset.gameAlarmSound=String(a.alarmPlayed);app.dataset.gameScore=s.score===null?'':String(s.score);
  q('gameCue').hidden=!s.active;text('gameCue',s.phase==='complete'?'MISSION COMPLETE':s.phase==='trip'||s.phase==='diagnosed'?'SIM UNIT STOPPED · CHECK DCS':s.running?'SIM RUNNING':s.phase==='sequence'?'START SEQUENCE':'SIM STOPPED');
  q('gameCue').dataset.phase=s.phase;
  q('gameIntro').hidden=s.active;q('gameBody').hidden=!s.active;
  if(s.phase!==priorPhase){if(s.phase==='running')sound.resetAlarm();if(s.phase==='idle')sound.stop();priorPhase=s.phase;}
  onState?.(s);
  if(!s.active)return;
  text('gameStatus',s.phase==='complete'?'RUNNING · COMPLETE':s.phase==='sequence'?'START SEQUENCE':s.phase==='trip'||s.phase==='diagnosed'?'TRIPPED':s.phase==='running'?'RUNNING':'STOPPED');
  q('gameStatus').dataset.phase=s.phase;text('gameClock',s.clock+' s');text('gameSource',fmt(s.source));text('gameReceiver',fmt(s.receiver));text('gameQuality',s.quality);q('gameQuality').dataset.bad=String(s.receiver===null);text('gameSvgSource',fmt(s.source));text('gameSvgReceiver',s.receiver===null?'NO DATA':fmt(s.receiver));text('gameSvgMotion',s.running?'RUNNING':'STOPPED');q('gameSignalLine').setAttribute('stroke',s.receiver===null?'#f5b869':'#80d9b6');
  q('gameAlarm').hidden=!s.alarm;text('gameAlarm',s.acked?'ACKNOWLEDGED · simulated unit remains stopped':'ALARM · unexpected stop / indication unavailable');
  q('gameAck').disabled=!s.alarm||s.acked;
  text('gameAudioToggle',a.enabled?'Sound on':'Sound off');q('gameAudioToggle').setAttribute('aria-pressed',String(a.enabled));text('gameAudioLabel',!a.available?'Audio unavailable on this browser':a.enabled?'Original virtual ambience enabled':'Sound muted · alarms remain visible');
  text('gameNotice',s.notice);q('gameReadiness').hidden=s.phase!=='stopped';q('gameBrief').disabled=!!s.checks.brief;q('gameInspect').disabled=!!s.checks.field;q('gameSignal').disabled=!!s.checks.signal;
  q('gameChecks').replaceChildren(...READY_ITEMS.map(item=>{const li=document.createElement('li');const b=document.createElement('b');b.textContent=s.checks[item.id]?'READY':'PENDING';b.dataset.good=String(!!s.checks[item.id]);li.append(item.label,b);return li;}));
  q('gameSeq').hidden=!['sequence','running'].includes(s.phase);
  q('gameSeqSteps').replaceChildren(...GAME_SEQUENCE.map((x,i)=>{const li=document.createElement('li'),b=document.createElement('b');b.textContent=s.seq>i?'DONE':s.seq===i?'ACTIVE':'PENDING';b.dataset.good=String(s.seq>i);li.append(x,b);return li;}));
  q('gameTrouble').hidden=!['trip','diagnosed','repaired'].includes(s.phase);q('gameDiagnose').disabled=s.phase!=='trip';q('gameChoice').disabled=s.phase!=='trip';q('gameRepairVisit').disabled=s.phase!=='diagnosed';q('gameVerify').disabled=s.phase!=='repaired';
  q('gameEvidence').replaceChildren(...[['DCS indication loss','dcs'],['Field source observation','source'],['Receiver observation','receiver'],['Restored indication','restored']].map(([x,k])=>{const li=document.createElement('li'),b=document.createElement('b');b.textContent=s.evidence[k]?'RECORDED':'PENDING';b.dataset.good=String(!!s.evidence[k]);li.append(x,b);return li;}));
  q('gameFieldA').disabled=s.phase!=='trip';q('gameFieldB').disabled=s.phase!=='trip';q('gameResult').hidden=!s.completed;text('gameScore',s.score===null?'—':s.score+' / 100');text('gameAttempts',String(s.attempts));text('gameBlocked',String(s.blocked));text('gameDuration',s.clock+' s');
  text('gameMode',canInspect()?'3D inspection available':'2D mode · virtual station evidence');
  if(dialog.open){drawTrend(s.samples);q('gameEvents').replaceChildren(...s.events.slice().reverse().map(e=>{const row=document.createElement('tr');for(const val of [e.time+' s',e.kind.toUpperCase(),e.text]){const td=document.createElement('td');td.textContent=val;row.append(td);}return row;}));}
 }
 function open(){
  if(game.state().phase==='trip')game.observeDcs();
  if(!dialog.open)dialog.showModal();
  if(game.state().alarm&&!game.state().acked)sound.ping();render();
 }
 function inspect(point){
  if(canInspect()){dialog.close();onInspect(point);}
  else{if(game.state().phase==='diagnosed'&&point==='mc')game.repair(point);else game.observeField(point);render();}
 }
 function begin(){onBeforeBegin?.();sound.resetAlarm();game.begin();tab='ops';setTab(tab);q('gameChoice').value='';render();}
 function setTab(id){tab=id;for(const b of dialog.querySelectorAll('[data-game-tab]'))b.setAttribute('aria-selected',String(b.dataset.gameTab===id));for(const x of dialog.querySelectorAll('[data-game-page]'))x.hidden=x.dataset.gamePage!==id;render();}
 q('tripGameToggle').onclick=open;q('fallbackGame').onclick=open;q('gameClose').onclick=()=>dialog.close();
 q('gameBegin').onclick=()=>{begin();void sound.toggle(true).then(render);};q('gameBeginSilent').onclick=()=>{begin();void sound.toggle(false).then(render);};
 q('gameAudioToggle').onclick=()=>{void sound.toggle(!sound.state().enabled).then(()=>{if(game.state().alarm&&!game.state().acked)sound.ping();render();});};
 q('gameVolume').oninput=e=>{sound.setVolume(e.target.value/100);render();};
 q('gameBrief').onclick=()=>{game.confirmBrief();render();};q('gameInspect').onclick=()=>inspect('level');
 q('gameSignal').onclick=()=>{game.checkSignal();render();};q('gameStart').onclick=()=>{game.start();render();};
 q('gameAck').onclick=()=>{game.acknowledge();render();};
 q('gameFieldA').onclick=()=>inspect('level');q('gameFieldB').onclick=()=>inspect('mc');q('gameRepairVisit').onclick=()=>inspect('mc');
 q('gameDiagnose').onclick=()=>{game.diagnose(q('gameChoice').value);render();};q('gameVerify').onclick=()=>{game.verify();render();};
 q('gameReplay').onclick=begin;q('gameEnd').onclick=()=>{game.end();sound.stop();render();onEnd?.();dialog.close();};
 for(const b of dialog.querySelectorAll('[data-game-tab]'))b.onclick=()=>setTab(b.dataset.gameTab);
 const timer=setInterval(()=>{if(game.state().active){const before=game.state().phase;game.tick();if(before!==game.state().phase&&game.state().phase==='trip'&&dialog.open){game.observeDcs();sound.ping();}render();}},1000);
 window.addEventListener('pagehide',()=>{clearInterval(timer);sound.stop();});
 function fieldAction(point){
  const s=game.state();
  if(s.phase==='diagnosed'&&point==='mc')return {label:'Restore virtual indication',action:()=>{game.repair(point);render();open();}};
  if((s.phase==='stopped'&&point==='level')||(s.phase==='trip'&&['level','mc'].includes(point)))return {label:'Record mission observation',action:()=>{game.observeField(point);render();open();}};
  return null;
 }
 setTab(tab);return {open,state:game.state,fieldAction,render};
}
