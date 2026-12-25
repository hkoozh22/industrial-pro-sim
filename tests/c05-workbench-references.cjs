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
w38:['Final position deviation',-28]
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
assert.equal(count,38);
// Cross-check a pressure-basis invariant independently of default values.
const dew=WF[33](-20,8,8);
near(dew.summary.find(x=>x[0]==='Target dew/frost point')[1],-20,1e-8,'equal-pressure dew/frost point');
console.log('PASS 38 workbench numerical reference cases; no independent specialist certification.');
