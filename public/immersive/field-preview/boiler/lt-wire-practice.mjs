/* Abstract training connectors, not actual terminal identities or electrical wiring. */
export function createWirePractice(levelTrainer){
 let active=false,sourcePicked=false,message='';
 const state=()=>({active,sourcePicked,connected:levelTrainer.snapshot().segments.find(s=>s.id==='s1').connected,message});
 return {
  state,
  start(){active=true;sourcePicked=false;message=state().connected?'Virtual lead connected. Lift it to practice.':'Tap the blue LT practice socket.';return state();},
  exit(){active=false;sourcePicked=false;message='';return state();},
  lift(){if(!active)return state();levelTrainer.setSegment('s1',false);sourcePicked=false;message='Lead lifted. Tap the blue LT practice socket.';return state();},
  pick(id){
   if(!active)return {ok:false,state:state()};
   if(state().connected){message='Lift the virtual lead before making a connection.';return {ok:false,state:state()};}
   if(id==='source'){sourcePicked=true;message='LT endpoint selected. Inspect the JB and tap the blue practice socket.';return {ok:true,navigate:'box',state:state()};}
   if(id==='decoy'){message='Wrong virtual socket. Select the blue training socket.';return {ok:false,state:state()};}
   if(id==='target'&&sourcePicked){levelTrainer.setSegment('s1',true);sourcePicked=false;message='Virtual lead restored. Check the loop signal.';return {ok:true,state:state()};}
   message='Select the LT practice socket first.';return {ok:false,state:state()};
  }
 };
}
