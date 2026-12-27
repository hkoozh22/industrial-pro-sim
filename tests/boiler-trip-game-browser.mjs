import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const mobile=process.env.FIELD_PROFILE==='mobile';
for(const gpu of [true,false]){
 const browser=await chromium.launch({headless:true,args:gpu?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl','--disable-gpu']});
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
 page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const p='boiler-'+(mobile?'mobile':'desktop')+'-game-'+(gpu?'3d':'2d'),app=page.locator('#app'),dialog=page.locator('#tripGameDialog');
 const click=id=>page.locator('#'+id).click(),attr=k=>app.getAttribute('data-'+k),phase=x=>page.locator('#app[data-game-phase='+x+']').waitFor();
 const shot=async n=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(await dialog.isVisible())assert.equal(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);await page.screenshot({path:p+'-'+n+'.png',timeout:120000});};
 const inspect=async(id,label='Record mission observation')=>{await click(id);if(gpu)await page.getByRole('button',{name:label,exact:true}).click();await dialog.waitFor();};
 try{
  await page.goto('http://127.0.0.1:8123/immersive/field-preview/boiler/',{waitUntil:'domcontentloaded'});
  await page.locator(gpu?'#app[data-ready=true]':'#app[data-boiler-fallback=true]').waitFor();
  await click(gpu?'tripGameToggle':'fallbackGame');await shot('intro');await click(gpu?'gameBegin':'gameBeginSilent');await phase('stopped');await click('gameStart');assert.match(await page.locator('#gameNotice').innerText(),/incomplete/);await shot('blocked');
  await click('gameBrief');await inspect('gameInspect');await click('gameSignal');await shot('ready');await click('gameStart');await phase('sequence');await shot('sequence');await phase('running');
  if(gpu){await page.locator('#app[data-game-audio=true]').waitFor();await click('gameClose');await page.getByRole('button',{name:'Air fan',exact:true}).click();await phase('running');await page.locator('#app[data-camera-transition=idle]').waitFor();const angle=await attr('fan-visual-angle');await page.waitForFunction(v=>document.querySelector('#app').dataset.fanVisualAngle!==v,angle,{timeout:15000});await shot('scene-running');}
  else{await page.locator('#app[data-game-audio=false]').waitFor();await shot('silent-running');}
  await phase('trip');
  if(gpu){const stop=await attr('fan-visual-angle');await page.waitForTimeout(650);assert.equal(await attr('fan-visual-angle'),stop);assert.equal(await attr('game-audio'),'false');await shot('scene-trip');await click('scadaToggle');assert.equal(await attr('game-alarm-sound'),'true');}
  else{assert.equal(await attr('game-alarm-sound'),'false');}
  assert.equal(await page.locator('#gameReceiver').innerText(),'NO DATA');assert.equal(await page.locator('#gameAlarm').isVisible(),true);await shot('trip');await click('gameAck');assert.equal(await attr('game-phase'),'trip');
  await page.getByRole('tab',{name:'Trends'}).click();assert.ok(await page.locator('#gameTrend circle').count()>0);await shot('trends');await page.getByRole('tab',{name:'Events (SOE)'}).click();assert.match(await page.locator('#gameEvents').innerText(),/Unexpected simulated stop/);await shot('events');await page.getByRole('tab',{name:'Overview & sequence'}).click();
  await inspect('gameFieldA');await inspect('gameFieldB');await page.locator('#gameChoice').selectOption('source');await click('gameDiagnose');assert.match(await page.locator('#gameNotice').innerText(),/does not match/);await page.locator('#gameChoice').selectOption('virtual-route');await click('gameDiagnose');await phase('diagnosed');
  await inspect('gameRepairVisit','Restore virtual indication');await phase('repaired');assert.equal(await attr('game-running'),'false');await shot('repaired');await click('gameVerify');await phase('stopped');await click('gameStart');assert.match(await page.locator('#gameNotice').innerText(),/incomplete/);await inspect('gameInspect');await click('gameSignal');await click('gameStart');await phase('complete');assert.equal(await attr('game-running'),'true');assert.ok(Number(await attr('game-score'))<100);await shot('complete');await click('gameEnd');await phase('idle');assert.deepEqual(errors,[]);
  console.log('PASS complete fictional Mission 01',gpu?'3D':'2D muted',mobile?'mobile':'desktop');
 }finally{await browser.close();}
}
