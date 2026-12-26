const fs=require('node:fs');
const assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const {W,WF}=new Function(js.slice(0,js.indexOf('const icons='))+'return {W,WF};')();
const p=Math.PI, g=9.80665;
const refs={
w1:['LRV',g*(.5*850-3.5*1000)/1000],
w2:['Span',g*3*.9],
w3:['Span',g*3*.25],
w4:['Output tolerance',.08],
w5:['Travel span',50],
w6:['Total series resistance',312],
w7:['Density-corrected volume',200*Math.sqrt(2/9)],
w8:['FF',.96-.28*Math.sqrt(.03/220.64)],
w9:['Capacity',5*p],
w10:['Calculated temperature',100],
w19:['Segment load',200],
w20:['Mass flow',.61*p*.05**2/4*Math.sqrt(2*800*20000/(1-.5**4))*3600],
w21:['Reference flow',500*6/1.01325*288.15/(313.15*.98)],
w22:['Expanded uncertainty',2*Math.sqrt(.05**2+.05**2/3+.01**2/12+.05**2/3+.02**2)],
w23:['Ideal end pressure',.6],
w24:['Level',50],
w25:['Buoyancy span',.3*g],
w26:['Time constant',30],
w27:['Sample pH estimate',8],
w28:['Actual conductivity',1000],
w29:['Ideal residence time',60*(120*p+50)/500],
w30:['Calculated gap',1.2],
w31:['Velocity RMS',2*p*50*.05/Math.sqrt(2)],
w32:['Shaft speed',3000],
w33:['Estimated net',800],
w34:['Water vapor fraction',129.06,.2],
w35:['RMSE',Math.sqrt(2)],
w36:['Expected DP change',-.6*850*g/1000],
w37:['Display residual',-54],
w38:['Final position deviation',-28],
w39:['Absolute pressure ratio',3.5],
w40:['Phase lag',90]
};
// Rounded standard zero-reference thermocouple table points (mV); inverse tolerance accounts for rounding.
// Reference basis: NIST ITS-90 thermocouple tables, https://srdata.nist.gov/its90/main/
const tc={w11:[100,4.096],w12:[100,5.269],w13:[100,4.279],w14:[100,6.319],w15:[100,2.774],w16:[100,.647],w17:[100,.646],w18:[1000,4.834]};
const near=(got,expected,tol,id)=>assert.ok(Number.isFinite(got)&&Math.abs(got-expected)<=tol,id+' actual '+got+' expected '+expected+' tol '+tol);
let count=0;
for(const [i,w] of W.entries()){
 let values=w.fields.map(f=>f.value),label,expected,tol;
 if(tc[w.id]){[expected,values[3]]=tc[w.id];values[2]=0;label='Calculated temperature';tol=.3;}
 else {[label,expected,tol]=refs[w.id];tol=tol??1e-6*Math.max(1,Math.abs(expected));}
 const z=WF[i](...values),m=z.summary.find(r=>r[0]===label);
 assert.ok(m,w.id+' missing metric '+label);
 near(m[1],expected,tol,w.id);count++;
 console.log('PASS numerical reference '+w.id+' '+label);
}
assert.equal(count,40);
// Cross-check a pressure-basis invariant independently of default values.
const dew=WF[33](-20,8,8);
near(dew.summary.find(x=>x[0]==='Target dew/frost point')[1],-20,1e-8,'equal-pressure dew/frost point');
console.log('PASS 40 workbench numerical reference cases; no independent specialist certification.');

// Independent non-default engineering invariants; no change to production formulas.
const metric=(z,label)=>{const row=z.summary.find(r=>r[0]===label);assert.ok(row,label);return row[1]};
const check=(z,label,value,id)=>near(metric(z,label),value,1e-8,id+' '+label);
// Hydrostatic dry leg: water at 0–2 m, no offset, half-span.
const dry=WF[0](0,2,0,1000,1000,0,0,g,-100,100);
check(dry,'LRV',0,'w1 dry');check(dry,'URV',2*g,'w1 dry');check(dry,'Actual level',50,'w1 dry');check(dry,'Expected output',12,'w1 dry');
// Changing reference head shifts both endpoints by equal amounts; span unchanged.
const wet=WF[0](0,2,0,1000,1000,1,1000,0,-100,100);
check(wet,'LRV',-g,'w1 wet');check(wet,'Span',2*g,'w1 wet');check(wet,'Expected output',12,'w1 wet');
assert.throws(()=>WF[0](2,2,0,1000,1000,0,0,0,-100,100));
// Balanced seal fill density: 3 m seal spacing, 2 m calibrated liquid range.
const seal=WF[1](0,2,1,4,900,1000,1000,-2.1*g,-100,100);
check(seal,'Fill head offset',-3*g,'w2');check(seal,'Span',1.8*g,'w2');check(seal,'Expected output',12,'w2');
assert.throws(()=>WF[1](0,4,1,4,900,1000,1000,0,-100,100));
// Two liquids: midpoint of 2 m interface with 200 kg/m³ density difference.
const inf=WF[2](2,800,1000,0,0,2,1.8*g);
check(inf,'Span',.4*g,'w3');check(inf,'Heavy layer',1,'w3');check(inf,'Expected output',12,'w3');
assert.throws(()=>WF[2](2,1000,800,0,0,2,0));
// Linear and square-root signal convention, with ascending and descending points.
for(const mode of [0,1]){const z=WF[3](10,90,.5,.1,mode);assert.equal(z.rows.length,9);near(z.rows[1][3],mode?12:8,1e-8,'w4 25% output');assert.equal(z.rows[0][0],'UP');assert.equal(z.rows[8][0],'DOWN');assert.equal(z.rows[8][3],4);}
const reverse=WF[4](80,20,1,.2);check(reverse,'Travel span',60,'w5 reverse');check(reverse,'Tolerance',.6,'w5 reverse');near(reverse.rows[2][2],50,1e-8,'w5 midpoint');assert.throws(()=>WF[4](20,20,1,.2));
// Incompressible square-root flow: equal densities, 25% design DP -> 50% flow.
const flow=WF[6](100,25,300,900,900);check(flow,'Density-corrected volume',150,'w7');check(flow,'Density-corrected mass',135000,'w7');check(flow,'Square-root output at design density',12,'w7');
console.log('PASS additional non-default level, interface, calibration, travel and flow engineering invariants');


/* Second independent batch — field basis, endpoints and adverse cases. */
// w6: one-way cable length must account for both conductors; fault-current margin.
const loop=WF[5](24,12,250,0,500,20,1,22);
check(loop,'Cable resistance',20,'w6');check(loop,'Worst-case margin',5.06,'w6');
assert.equal(metric(WF[5](18,12,250,0,500,20,1,22),'Voltage budget'),'INSUFFICIENT');
// w8: same flow, decreasing outlet pressure; choked case is capped, flashing flagged.
const cv=WF[7](1,.5,.2,200,10,5,4.5,10,5,2,10,5,.1);
const cap=.25*(5-(.96-.28*Math.sqrt(.2/200))*.2);
near(cv.rows[0][3],10/Math.sqrt(.5),1e-8,'w8 nonchoked');
near(cv.rows[1][3],10/Math.sqrt(cap),1e-8,'w8 choked');near(cv.rows[2][3],cv.rows[1][3],1e-8,'w8 flashing cap');
assert.equal(cv.rows[1][5],'CHOKED');assert.equal(cv.rows[2][5],'FLASHING');
assert.throws(()=>WF[7](1,.5,.2,200,10,5,5,10,5,2,10,5,.1));
// w9: half-full straight cylinder, complementary volumes, exact full endpoint.
const tank=WF[8](2,5,1,900,20);check(tank,'Actual volume',2.5*Math.PI,'w9');check(tank,'Inventory',2250*Math.PI,'w9');
near(tank.rows[1][2]+tank.rows[4][2],5*Math.PI,1e-8,'w9 complementary volumes');
assert.equal(tank.rows.at(-1)[0],100);assert.throws(()=>WF[8](2,5,2.1,900,20));
// w10: IEC nominal Pt1000 at 100 C: 1385.055 Ω plus 2 Ω lead.
const rtd=WF[9](1000,0,200,1387.055,2);check(rtd,'Corrected resistance',1385.055,'w10');check(rtd,'Calculated temperature',100,'w10');check(rtd,'Expected linear output',12,'w10');
assert.throws(()=>WF[9](500,0,200,1387.055,2));assert.throws(()=>WF[9](100,0,200,1,2));
// w19: 40 mA flows in first trunk; only 20 mA in second; unloaded node not a device.
const ff=WF[18](24,100,40,40,5,500,1,20,100,500,1,20,100,500,0,20,100,10,15);
check(ff,'Segment load',45,'w19');check(ff,'Spare after reserve',40,'w19');check(ff,'Lowest device voltage',22.72,'w19');assert.equal(ff.rows[2][4],'N/A');
assert.equal(metric(WF[18](24,50,40,40,5,500,1,20,100,500,1,20,100,500,0,20,100,10,15),'DC budget'),'INSUFFICIENT');
// w20: change DP by four times at constant fluid properties -> twice actual flow.
const ori1=WF[19](100,50,5,800,.61,1,1,600),ori2=WF[19](100,50,20,800,.61,1,1,600);
check(ori2,'Beta ratio',.5,'w20');near(metric(ori2,'Mass flow'),2*metric(ori1,'Mass flow'),1e-8,'w20 DP ratio');
near(metric(ori2,'Upstream volume flow')*800,metric(ori2,'Mass flow'),1e-8,'w20 mass/volume');
assert.throws(()=>WF[19](100,100,20,800,.61,1,1,600));
// w21: same actual/reference temperature and Z; absolute pressure ratio sets flow.
const gas=WF[20](100,4,20,1,2,20,1,28);
check(gas,'Reference flow',200,'w21');check(gas,'Conversion factor',2,'w21');
near(gas.rows[0][4]*gas.rows[0][5],gas.rows[1][4]*gas.rows[1][5],1e-8,'w21 mass conservation');
assert.throws(()=>WF[20](100,0,20,1,2,20,1,28));
// w22: reference expanded 0.2% / k=2 -> 0.1% standard; output k=2 -> 0.2%.
const budget=e=>WF[21](e,.5,.2,2,0,1,0,0,0,2);
check(budget(.2),'Expanded uncertainty',.2,'w22');check(budget(.2),'Guard band acceptance limit',.3,'w22');
assert.equal(metric(budget(.2),'Decision'),'PASS (guard band)');assert.equal(metric(budget(.4),'Decision'),'REVIEW');assert.equal(metric(budget(-.6),'Decision'),'FAIL (outside tolerance)');
// w23: 100 cm² area gives 1000 N/bar, preload 200 N, 10 N/mm x 20 mm.
const act=WF[22](100,10,200,20,30,.2,.4);
check(act,'Ideal start pressure',.2,'w23');check(act,'Ideal end pressure',.4,'w23');near(act.rows[2][4]-act.rows[2][5],.06,1e-8,'w23 friction band');
// w24: radar distance decreases as indicated level rises; invalid limits remain flagged.
const radar=WF[23](10,2,6,1,12);
check(radar,'Level',50,'w24');check(radar,'Expected linear level output',12,'w24');assert.equal(radar.rows[0][1],10);assert.equal(radar.rows[4][1],2);
assert.equal(metric(WF[23](10,.5,.5,1,12),'Actual echo distance'),'OUTSIDE LIMITS');
// w25: 1 L displacement, densities 0 and 1000 kg/m³ -> 1 kg buoyancy span.
const dis=WF[24](1000,2,0,1000,100,1.5*g);check(dis,'Buoyancy span',g,'w25');check(dis,'Interface / immersion',50,'w25');check(dis,'Linear output',12,'w25');
// w26: negative gain; 5 s dead time and 10 s time constant.
const fop=WF[25](20,30,80,60,5,15);check(fop,'Process gain',-2,'w26');check(fop,'Time constant',10,'w26');
near(fop.rows[4][1],80-20*(1-Math.exp(-1)),1e-8,'w26 response');assert.equal(fop.rows[1][1],80);
// w27: signed negative slope, pH7 zero output; 30 mV corresponds to pH6.5.
const ph=WF[26](4,7,180,0,25,30);check(ph,'Signed slope',-60,'w27');check(ph,'Sample pH estimate',6.5,'w27');
assert.throws(()=>WF[26](7,7,180,0,25,30));
// w28: conductance × cell constant; 2%/°C, sample 35°C and reference 25°C.
const cond=WF[27](600,2,35,25,2);check(cond,'Actual conductivity',1200,'w28');check(cond,'Reference conductivity',1000,'w28');check(cond,'Reference resistivity',1000,'w28');
assert.throws(()=>WF[27](600,2,0,100,2));
// w29: 2 mm ID, 1 m tube plus 1 mL; volume in mL, flow in mL/min.
const sample=WF[28](2,1,1,60);check(sample,'Tube volume',Math.PI,'w29');check(sample,'Ideal residence time',Math.PI+1,'w29');near(sample.rows[3][2],(Math.PI+1)/2,1e-8,'w29 doubling flow');
// w30: negative calibrated voltage slope, positive displacement.
const prox=WF[29](1,-8,-8,-12,.5,2);check(prox,'Calculated gap',1.5,'w30');check(prox,'Gap change',500,'w30');
assert.equal(metric(WF[29](1,-8,-8,-20,.5,2),'Range check'),'OUTSIDE ENTERED LIMITS');
// w31: 100 µm peak-to-peak, 10 Hz, sine-wave RMS (never treat p-p as peak).
const vib=WF[30](10,100);check(vib,'Displacement peak',50,'w31');
check(vib,'Velocity RMS',Math.PI/Math.SQRT2,'w31');near(vib.rows[2][1],2*Math.PI**2/100/Math.SQRT2,1e-8,'w31 acceleration RMS');
// w32: 60 pulses per rev, 3000 Hz -> 3000 rpm, no factor-60 mistake.
const speed=WF[31](3000,60,3000);check(speed,'Shaft speed',3000,'w32');check(speed,'Rotational frequency',50,'w32');assert.throws(()=>WF[31](3000,60.5,3000));
// w33: four 1000 kg cells in parallel, 2 mV/V x 10 V => 20 mV span, not 80.
const load=WF[32](1000,2,10,4,10.5,.5,200);check(load,'Nominal full-scale signal',20,'w33');check(load,'Estimated gross',2000,'w33');check(load,'Estimated net',1800,'w33');
console.log('PASS 19 additional workbench field-basis, endpoint and adverse-condition cases');


// Third field-basis batch — the remaining 13 workbenches.
// NIST Monograph 175 Appendix B tables B2.1.1–B9.1.1 (mV, ITS-90, 0°C ref).
// https://nvlpubs.nist.gov/nistpubs/Legacy/MONO/nistmonograph175.pdf
// Independently tabulated reference junction (40°C), hot junction (100°C)
// and rounded raw terminal EMF = E(hot)-E(reference). B uses 50°C/1000°C.
// Tolerances cover rounded 1 µV table resolution; not sensor accuracy.
const cjcCases=[
 [10,'K',40,100,1.612,4.096,0,200],
 [11,'J',40,100,2.059,5.269,0,200],
 [12,'T',40,100,1.612,4.279,0,200],
 [13,'E',40,100,2.420,6.319,0,200],
 [14,'N',40,100,1.065,2.774,0,200],
 [15,'R',40,100,.232,.647,0,200],
 [16,'S',40,100,.235,.646,0,200],
 [17,'B',50,1000,.002,4.834,500,1500]
];
for(const [i,type,cj,hot,eCold,eHot,lo,hi] of cjcCases){
 const z=WF[i](lo,hi,cj,eHot-eCold);
 near(metric(z,'Cold junction equivalent'),eCold,.00051,'w'+(i+1)+' '+type+' CJC µV rounding');
 near(metric(z,'Compensated EMF'),eHot,.00051,'w'+(i+1)+' '+type+' compensated');
 near(metric(z,'Calculated temperature'),hot,.25,'w'+(i+1)+' '+type+' inversion');
 near(metric(z,'Expected linear output'),12,.025,'w'+(i+1)+' '+type+' midspan current');
 near(z.rows[2][2],eHot,.00051,'w'+(i+1)+' '+type+' row zero-reference');
 near(z.rows[2][3],eHot-eCold,.0011,'w'+(i+1)+' '+type+' row raw terminal EMF');
 assert.throws(()=>WF[i](hi,lo,cj,eHot-eCold));
}
assert.throws(()=>WF[17](250,1500,0,0),'Type B rejects ambiguous low-temperature inverse');
const negT=WF[12](-100,100,40,-3.379-1.612);
near(metric(negT,'Calculated temperature'),-100,.25,'w13 T negative terminal EMF');
console.log('PASS 8 nonzero-reference ITS-90 thermocouple workbenches');
// w34: pressure ratio preserves water fraction, partial pressure changes with absolute pressure.
const moisture=WF[33](0,2,1);
check(moisture,'Water vapor fraction',3056.05,'w34');
check(moisture,'Target water vapor pressure',305.605,'w34');
assert.ok(metric(moisture,'Target dew/frost point')<0,'w34 pressure reduction lowers dew/frost point');
const mt=metric(moisture,'Target dew/frost point'),round=WF[33](mt,1,2);
near(metric(round,'Target dew/frost point'),0,.002,'w34 round-trip pressure basis');
assert.throws(()=>WF[33](50,.1,1),'w34 invalid vapor fraction');
assert.throws(()=>WF[33](-60,100,.1),'w34 unsupported inverse range');
// w35: signed average, normalized absolute/RMS, trapezoidal IAE and output samples counted separately.
const perf=WF[34](0,200,80,5,70,80,90,100,60,0,30,60,100,50);
check(perf,'Mean signed error',0,'w35');check(perf,'Mean absolute error',6,'w35');
check(perf,'RMSE',Math.sqrt(200)/2,'w35');check(perf,'Approximate IAE',225,'w35');check(perf,'Samples at output limits',2,'w35');
assert.deepEqual(perf.rows.map(r=>r[0]),[0,5,10,15,20]);assert.throws(()=>WF[34](200,0,80,5,70,80,90,100,60,0,30,60,100,50));
// w36: wet reference head offset, independent process level falls 1 m; observed DP includes +1 kPa residual.
const dpRef=WF[35](1000,1000,1,1000,3,2,0,1,-g+1,.5);
check(dpRef,'Expected DP A',0,'w36');check(dpRef,'Expected DP B',-g,'w36');check(dpRef,'Expected DP change',-g,'w36');
check(dpRef,'Residual change',1,'w36');check(dpRef,'Equivalent additional LP pressure change',-1,'w36');
assert.equal(metric(dpRef,'Comparison'),'REVIEW DISCREPANCY');
assert.equal(metric(WF[35](1000,1000,1,1000,3,2,0,1,-g,.5),'Comparison'),'WITHIN ENTERED THRESHOLD');
// w37: TX engineering 0–200 vs DCS −50–50; same current, stage-specific span.
const chain=WF[36](100,100,0,200,12,12,-50,50,2,1);
check(chain,'Expected transmitter current',12,'w37');check(chain,'Measured current equivalent',100,'w37');
check(chain,'Raw channel equivalent',0,'w37');check(chain,'Display residual',2,'w37');check(chain,'Stages outside entered threshold',1,'w37');
assert.equal(metric(chain,'TX/DCS range comparison'),'DIFFERENT NUMERIC ENDPOINTS');
assert.deepEqual(chain.rows.map(r=>r[5]),['WITHIN THRESHOLD','WITHIN THRESHOLD','WITHIN THRESHOLD','REVIEW']);
assert.throws(()=>WF[36](100,100,200,0,12,12,-50,50,2,1));
// w38: demand, feedback and independently measured travel differ; never equate demand with travel.
const stroke=WF[37](20,20,20,20,70,65,45,43,2);
check(stroke,'Command change',50,'w38');check(stroke,'Demand change',45,'w38');
check(stroke,'Independent travel change',23,'w38');check(stroke,'Final position deviation',-22,'w38');
check(stroke,'Feedback deviation from independent B',2,'w38');
assert.deepEqual(stroke.rows.map(r=>r[4]),['REVIEW','REVIEW','WITHIN THRESHOLD','REVIEW']);
console.log('PASS 13 remaining workbench non-default field-basis cases (38 original workbenches covered in cumulative batches; no independent A04 certification)');

// w39: positive absolute pressures, same basis and sign retained.
check(WF[38](4,10),'Absolute pressure ratio',2.5,'w39');check(WF[38](4,10),'Pressure rise',6,'w39');check(WF[38](5,5),'Absolute pressure ratio',1,'w39');assert.throws(()=>WF[38](0,7));assert.throws(()=>WF[38](2,-1));
// w40: independent one-turn time and phase references.
check(WF[39](6000,2.5),'Phase lag',90,'w40');check(WF[39](6000,2.5),'Revolution period',10,'w40');check(WF[39](1200,25),'Phase lag',180,'w40');check(WF[39](3000,20),'Phase lag',0,'w40 endpoint');assert.throws(()=>WF[39](3000,21));assert.throws(()=>WF[39](0,5));assert.throws(()=>WF[39](3000,-1));console.log('PASS compressor absolute pressure ratio and 1X phase lag references including invalid boundaries.');
