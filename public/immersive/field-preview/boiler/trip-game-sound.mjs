// Original, non-musical, synthetic industrial ambience and notification SFX.
export function createTripSound(){
 let ctx,master,motor,noise,hum,enabled=false,level=.45,running=false,alarmPlayed=false;
 function setup(){
  const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return false;
  if(ctx)return true;
  ctx=new C();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  motor=ctx.createGain();motor.gain.value=0;motor.connect(master);
  const n=ctx.sampleRate*2,buffer=ctx.createBuffer(1,n,ctx.sampleRate),d=buffer.getChannelData(0);
  let last=0;for(let i=0;i<n;i++){last=.86*last+.14*(Math.random()*2-1);d[i]=last;}
  noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;
  const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=480;filter.Q.value=.5;
  const g=ctx.createGain();g.gain.value=.38;noise.connect(filter);filter.connect(g);g.connect(motor);noise.start();
  hum=ctx.createOscillator();hum.type='triangle';hum.frequency.value=58;const h=ctx.createGain();h.gain.value=.04;hum.connect(h);h.connect(motor);hum.start();
  return true;
 }
 function sync(){if(!ctx)return;const t=ctx.currentTime;master.gain.setTargetAtTime(enabled?level:0,t,.06);motor.gain.setTargetAtTime(running?1:0,t,.13);}
 async function toggle(on){enabled=!!on;try{if(enabled&&setup())await ctx.resume();else if(enabled){enabled=false;}}catch{enabled=false;}sync();return state();}
 function setRunning(on){running=!!on;sync();}
 function setVolume(v){level=Math.max(0,Math.min(1,Number(v)||0));sync();}
 function ping(){
  if(alarmPlayed||!enabled||!ctx||ctx.state!=='running')return false;alarmPlayed=true;
  for(let i=0;i<2;i++){const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.27;o.type='sine';o.frequency.value=760;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.025);g.gain.linearRampToValueAtTime(0,t+.16);o.connect(g);g.connect(master);o.start(t);o.stop(t+.18);}
  return true;
 }
 function resetAlarm(){alarmPlayed=false;}
 function state(){return {enabled,available:!!(globalThis.AudioContext||globalThis.webkitAudioContext),playing:enabled&&running&&ctx?.state==='running',alarmPlayed,volume:level};}
 function stop(){setRunning(false);resetAlarm();}
 return {toggle,setRunning,setVolume,ping,resetAlarm,state,stop};
}
