/* Official provider iframe playback, no media downloads or proxies. */
(function(){
'use strict';
const items={
  "dp-level": {
    "title": "DP level measurement",
    "maker": "Emerson · Rosemount",
    "url": "https://videos.emerson.com/detail/video/5017802742001/dp-technology-explained-using-the-rosemount-dp-level-system",
    "brightcove": "5017802742001"
  },
  "dp-flow": {
    "title": "How differential pressure flow works",
    "maker": "Emerson · Rosemount",
    "url": "https://videos.emerson.com/detail/video/3867778000001/how-differential-pressure-flow-works",
    "brightcove": "3867778000001"
  },
  "dvc": {
    "title": "DVC6200 configuration overview",
    "maker": "Emerson · Fisher",
    "url": "https://videos.emerson.com/detail/videos/fisher/video/3725378096001/how-to-setup-a-dvc6200-digital-valve-controller",
    "brightcove": "3725378096001"
  },
  "coriolis": {
    "title": "Coriolis measuring principle",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=XIIViaNITIw",
    "youtube": "XIIViaNITIw"
  },
  "mag": {
    "title": "Electromagnetic measuring principle",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=f949gpKdCI4",
    "youtube": "f949gpKdCI4"
  },
  "radar-guide": {
    "title": "Radar technology, antennas and beam angles",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=Br5f3z6EBuA",
    "youtube": "Br5f3z6EBuA"
  },
  "vortex": {
    "title": "Vortex measuring principle",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=GmTmDM7jHzA",
    "youtube": "GmTmDM7jHzA"
  },
  "ultrasonic": {
    "title": "Ultrasonic measuring principle",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=Bx2RnrfLkQg",
    "youtube": "Bx2RnrfLkQg"
  },
  "orifice": {
    "title": "Differential pressure flow — orifice, nozzle and Venturi",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=oUd4WxjoHKY",
    "youtube": "oUd4WxjoHKY"
  },
  "glass": {
    "title": "Level indication with sight glass",
    "maker": "WIKA Group",
    "url": "https://www.youtube.com/watch?v=IzqYvz6SWrY",
    "youtube": "IzqYvz6SWrY"
  },
  "maglevel": {
    "title": "Magnetic level indication — BM26A example",
    "maker": "KROHNE Group",
    "url": "https://www.youtube.com/watch?v=7xJQhXktlxM",
    "youtube": "7xJQhXktlxM"
  },
  "hydro": {
    "title": "Hydrostatic level with side-mounted pressure sensor",
    "maker": "WIKA Group",
    "url": "https://www.youtube.com/watch?v=T2OPoEod_jM",
    "youtube": "T2OPoEod_jM"
  },
  "ph": {
    "title": "Potentiometric pH measurement",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=P1wRXTl2L3I",
    "youtube": "P1wRXTl2L3I"
  },
  "conductivity": {
    "title": "Electrical conductivity measurement",
    "maker": "Endress+Hauser Group",
    "url": "https://www.youtube.com/watch?v=5qxenj3NpE0",
    "youtube": "5qxenj3NpE0"
  }
};
Object.assign(items,{"bn-probes":{"title":"Proximity Probes and Other Sensors","maker":"Bently Nevada · Baker Hughes","url":"https://www.youtube.com/watch?v=4dfgGg0lJoI","youtube":"4dfgGg0lJoI"},"bn3500":{"title":"Introduction to 3500","maker":"Bently Nevada · Baker Hughes","url":"https://www.youtube.com/watch?v=mACErK4rtFw","youtube":"mACErK4rtFw"},"bn-phase":{"title":"Everything you ever wanted to know about Keyphasors","maker":"Bently Nevada · Baker Hughes","url":"https://www.youtube.com/watch?v=C3-l0jYMAXE","youtube":"C3-l0jYMAXE"}});
Object.assign(items,{"bn-runout":{"title":"Glitch & Runout","maker":"Bently Nevada · Baker Hughes","url":"https://www.youtube.com/watch?v=0YJa9zckd3c","youtube":"0YJa9zckd3c"},"bn-plots":{"title":"Interpreting Turbomachinery Plots","maker":"Bently Nevada · Baker Hughes","url":"https://www.youtube.com/watch?v=jWis3PMUON4","youtube":"jWis3PMUON4"},"bn-recip":{"title":"Reciprocating Compressor Sensors","maker":"Bently Nevada · Baker Hughes","url":"https://www.youtube.com/watch?v=EeGfkN3mbTs","youtube":"EeGfkN3mbTs"}});
const live=new Set();
function n(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function stopAll(){for(const stop of Array.from(live))stop(false)}
function src(video){
 if(video.youtube&&/^[A-Za-z0-9_-]{11}$/.test(video.youtube))return 'https://www.youtube-nocookie.com/embed/'+video.youtube+'?autoplay=1&playsinline=1&rel=0';
 if(video.brightcove&&/^\d{13}$/.test(video.brightcove))return 'https://players.brightcove.net/2270581185001/cCoutLMn_default/index.html?videoId='+video.brightcove+'&autoplay=true&playsinline=true';
 return null
}
function mount(parent,key,{sourceLink=true}={}){
 const video=Object.hasOwn(items,key)?items[key]:null;if(!video||!src(video))return false;
 const box=n('div','saVideoPlayer');box.dataset.videoKey=key;
 const actions=n('div','saVideoActions'),play=n('button','saVideoPlay','▶ Play here'),close=n('button','saVideoClose','Close video');
 play.type=close.type='button';play.setAttribute('aria-label','Play here: '+video.title);close.setAttribute('aria-label','Close video: '+video.title);close.hidden=true;
 actions.append(play,close);
 if(sourceLink){const a=n('a','saVideoSource','Open original video ↗');a.href=video.url;a.target='_blank';a.rel='noopener noreferrer';actions.append(a)}
 const stage=n('div','saVideoStage'),status=n('p','saVideoStatus','Video loads from the manufacturer’s video provider only after you choose Play here.');
 stage.hidden=true;status.setAttribute('aria-live','polite');box.append(actions,stage,status);parent.append(box);
 let frame=null,timer=null;
 function stop(focus=false){if(timer!==null){clearTimeout(timer);timer=null}if(frame){frame.removeAttribute('src');frame.remove();frame=null}
   stage.hidden=true;play.hidden=false;close.hidden=true;status.textContent='Video loads on request.';live.delete(stop);if(focus)play.focus()}
 play.addEventListener('click',()=>{stopAll();frame=n('iframe','saVideoFrame');frame.title=video.title+' — '+video.maker;
   frame.setAttribute('allow','autoplay; encrypted-media; picture-in-picture; fullscreen');frame.setAttribute('allowfullscreen','');frame.referrerPolicy='strict-origin-when-cross-origin';
   frame.src=src(video);stage.replaceChildren(frame);stage.hidden=false;play.hidden=true;close.hidden=false;
   status.textContent='Loading the embedded player. If playback is unavailable, use the original video link.';
   live.add(stop);frame.addEventListener('load',()=>{if(frame){status.textContent='Use the embedded player controls to play or pause. The original video link remains available.'}});
   timer=setTimeout(()=>{if(frame)status.textContent='If playback is not available in this browser, open the original video.'},12000);
 });
 close.addEventListener('click',()=>stop(true));return true
}
window.SA_LEARNING_VIDEO={items,mount,stopAll};
})();