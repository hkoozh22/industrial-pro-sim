/* Display and history only: consumes the existing isolated virtual signal model.
 * No real control outputs, plant connection, process conditions or safety logic. */
export function createSignalMonitor({limit=80}={}){
 if(!Number.isInteger(limit)||limit<3)throw new RangeError('History capacity must be at least 3');
 let last=null,lastKey='',seq=0,samples=[],events=[],alarm={active:false,acknowledged:false},eventTime=null;
 const add=(type,text)=>{events.unshift({seq:++seq,type,text,time:eventTime});events=events.slice(0,limit);};
 const data=()=>({input:last?.level??null,pv:last?.plcLevel??null,ma:last?.plcMa??null,quality:last?.quality??'NO DATA',sourceMa:last?.commandMa??null,exercise:last?.exercise?{...last.exercise}:null,segments:last?.segments.map(x=>last.exercise?{id:x.id,label:x.label,connected:null}:{...x})??[],alarm:{...alarm},samples:samples.map(x=>({...x})),events:events.map(x=>({...x}))});
 return {
  observe(s){
   if(last&&!!last.exercise!==!!s.exercise){last=null;lastKey='';seq=0;samples=[];events=[];alarm={active:false,acknowledged:false};}
   eventTime=s.exercise?.time??null;
   const key=JSON.stringify([s.level,s.plcLevel,s.segments.map(x=>[x.id,x.connected]),s.exercise?.time,s.exercise?.repairedAt]);
   if(key===lastKey)return data();
   if(!last){add('INFO','Virtual signal monitoring initialized');}
   else {
    if(last.level!==s.level)add('INFO','Virtual source changed to '+s.level.toFixed(1)+'%');
    if(!s.exercise)for(const l of s.segments){const old=last.segments.find(x=>x.id===l.id);if(old&&old.connected!==l.connected)add(l.connected?'RESTORED':'OPEN PATH',l.label+(l.connected?' restored':' opened'));}
   }
   if(!s.complete&&!alarm.active){alarm={active:true,acknowledged:false};add('ALARM','PLC virtual analog input quality BAD');}
   if(s.complete&&alarm.active){alarm={active:false,acknowledged:false};add('NORMAL','PLC virtual analog input quality GOOD');}
   last={...s,exercise:s.exercise?{...s.exercise}:null,segments:s.segments.map(x=>({...x}))};lastKey=key;
   samples.push({seq:samples.length? samples[samples.length-1].seq+1:1,source:s.level,pv:s.plcLevel,time:s.exercise?.time??null});samples=samples.slice(-limit);
   return data();
  },
  acknowledge(){if(alarm.active&&!alarm.acknowledged){alarm.acknowledged=true;add('ACK','Operator acknowledged virtual signal alarm');}return data();},
  snapshot:data,clearHistory(){samples=last?[{seq:1,source:last.level,pv:last.plcLevel,time:last.exercise?.time??null}]:[];events=[];seq=0;add('INFO','Monitor history cleared');return data();}
 };
}
