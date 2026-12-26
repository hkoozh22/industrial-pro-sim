const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const quick=[
  {
    "id": "c1",
    "title": "4–20 mA → PV",
    "expected": 50,
    "unit": "engineering units"
  },
  {
    "id": "c2",
    "title": "PV → 4–20 mA",
    "expected": 12,
    "unit": "mA"
  },
  {
    "id": "c3",
    "title": "4–20 mA → %",
    "expected": 50,
    "unit": "%"
  },
  {
    "id": "c4",
    "title": "% → 4–20 mA",
    "expected": 12,
    "unit": "mA"
  },
  {
    "id": "c5",
    "title": "0–20 mA scaling",
    "expected": 50,
    "unit": "engineering units"
  },
  {
    "id": "c6",
    "title": "1–5 V scaling",
    "expected": 50,
    "unit": "engineering units"
  },
  {
    "id": "c7",
    "title": "0–10 V scaling",
    "expected": 50,
    "unit": "engineering units"
  },
  {
    "id": "c8",
    "title": "3–15 psi → %",
    "expected": 50,
    "unit": "%"
  },
  {
    "id": "c9",
    "title": "4–20 mA → 3–15 psi",
    "expected": 9,
    "unit": "psi"
  },
  {
    "id": "c10",
    "title": "Error % of span",
    "expected": 1,
    "unit": "% span"
  },
  {
    "id": "c11",
    "title": "Signed measurement error",
    "expected": 1,
    "unit": "engineering units"
  },
  {
    "id": "c12",
    "title": "Error % of reading",
    "expected": 2,
    "unit": "%"
  },
  {
    "id": "c13",
    "title": "Tolerance in engineering units",
    "expected": 0.5,
    "unit": "engineering units"
  },
  {
    "id": "c14",
    "title": "Hysteresis % span",
    "expected": 0.3,
    "unit": "% span"
  },
  {
    "id": "c15",
    "title": "Range span",
    "expected": 100,
    "unit": "engineering units"
  },
  {
    "id": "c16",
    "title": "Turndown ratio",
    "expected": 10,
    "unit": ":1"
  },
  {
    "id": "c17",
    "title": "Test uncertainty ratio",
    "expected": 5,
    "unit": ":1"
  },
  {
    "id": "c18",
    "title": "bar → kPa",
    "expected": 100,
    "unit": "kPa"
  },
  {
    "id": "c19",
    "title": "psi → bar",
    "expected": 6.89475729,
    "unit": "bar"
  },
  {
    "id": "c20",
    "title": "bar → psi",
    "expected": 14.5037738,
    "unit": "psi"
  },
  {
    "id": "c21",
    "title": "mmH₂O → kPa",
    "expected": 9.80665,
    "unit": "kPa"
  },
  {
    "id": "c22",
    "title": "inH₂O → mbar",
    "expected": 24.908891,
    "unit": "mbar"
  },
  {
    "id": "c23",
    "title": "Gauge → absolute",
    "expected": 101.325,
    "unit": "kPa abs"
  },
  {
    "id": "c24",
    "title": "Absolute → gauge",
    "expected": 0,
    "unit": "kPa g"
  },
  {
    "id": "c25",
    "title": "Hydrostatic pressure",
    "expected": 19.6133,
    "unit": "kPa"
  },
  {
    "id": "c26",
    "title": "Pressure → liquid head",
    "expected": 2,
    "unit": "m"
  },
  {
    "id": "c27",
    "title": "Wet-leg DP — LRV",
    "expected": -29.41995,
    "unit": "kPa"
  },
  {
    "id": "c28",
    "title": "Wet-leg DP — URV",
    "expected": 0,
    "unit": "kPa"
  },
  {
    "id": "c29",
    "title": "DP level %",
    "expected": 50,
    "unit": "%"
  },
  {
    "id": "c30",
    "title": "Dry-leg range point",
    "expected": 15.69064,
    "unit": "kPa"
  },
  {
    "id": "c31",
    "title": "Interface — heavy liquid height",
    "expected": 1,
    "unit": "m"
  },
  {
    "id": "c32",
    "title": "DP → flow %",
    "expected": 50,
    "unit": "% flow"
  },
  {
    "id": "c33",
    "title": "Flow % → DP %",
    "expected": 25,
    "unit": "% DP"
  },
  {
    "id": "c34",
    "title": "DP current → flow",
    "expected": 50,
    "unit": "flow units"
  },
  {
    "id": "c35",
    "title": "Volume flow → mass flow",
    "expected": 8000,
    "unit": "kg/h"
  },
  {
    "id": "c36",
    "title": "Mass flow → volume flow",
    "expected": 10,
    "unit": "m³/h"
  },
  {
    "id": "c37",
    "title": "Pipe velocity",
    "expected": 1.4147106052612919,
    "unit": "m/s"
  },
  {
    "id": "c38",
    "title": "Reynolds number",
    "expected": 50000,
    "unit": "dimensionless"
  },
  {
    "id": "c39",
    "title": "Ideal gas actual → reference volume",
    "expected": 179.7187268689859,
    "unit": "m³/h at reference"
  },
  {
    "id": "c40",
    "title": "°C → °F",
    "expected": 212,
    "unit": "°F"
  },
  {
    "id": "c41",
    "title": "°F → °C",
    "expected": 100,
    "unit": "°C"
  },
  {
    "id": "c42",
    "title": "°C → K",
    "expected": 298.15,
    "unit": "K"
  },
  {
    "id": "c43",
    "title": "Pt100 resistance (0–850 °C)",
    "expected": 138.5055,
    "unit": "Ω"
  },
  {
    "id": "c44",
    "title": "Pt100 resistance (−200–0 °C)",
    "expected": 80.306281875,
    "unit": "Ω"
  },
  {
    "id": "c45",
    "title": "Pt1000 resistance (0–850 °C)",
    "expected": 1385.055,
    "unit": "Ω"
  },
  {
    "id": "c46",
    "title": "Pt100 Ω → °C (0–850 °C)",
    "expected": 100,
    "unit": "°C"
  },
  {
    "id": "c47",
    "title": "Ohm's law — voltage",
    "expected": 5,
    "unit": "V"
  },
  {
    "id": "c48",
    "title": "Ohm's law — current",
    "expected": 20,
    "unit": "mA"
  },
  {
    "id": "c49",
    "title": "Ohm's law — resistance",
    "expected": 250,
    "unit": "Ω"
  },
  {
    "id": "c50",
    "title": "DC power",
    "expected": 0.48,
    "unit": "W"
  },
  {
    "id": "c51",
    "title": "Loop voltage budget",
    "expected": 7,
    "unit": "V margin"
  },
  {
    "id": "c52",
    "title": "Maximum loop resistance",
    "expected": 545.4545454545455,
    "unit": "Ω"
  },
  {
    "id": "c53",
    "title": "Cable voltage drop — DC",
    "expected": 0.08,
    "unit": "V"
  },
  {
    "id": "c54",
    "title": "Parallel resistors",
    "expected": 125,
    "unit": "Ω"
  },
  {
    "id": "c55",
    "title": "Series resistors",
    "expected": 350,
    "unit": "Ω"
  },
  {
    "id": "c56",
    "title": "Cv → Kv",
    "expected": 86.5,
    "unit": "Kv"
  },
  {
    "id": "c57",
    "title": "Kv → Cv",
    "expected": 100,
    "unit": "Cv"
  },
  {
    "id": "c58",
    "title": "Liquid Cv estimate",
    "expected": 31.622776601683793,
    "unit": "Cv"
  },
  {
    "id": "c59",
    "title": "Liquid Kv estimate",
    "expected": 10,
    "unit": "Kv"
  },
  {
    "id": "c60",
    "title": "Actuator force — ideal piston",
    "expected": 3926.990816987242,
    "unit": "N"
  },
  {
    "id": "c61",
    "title": "Linear travel %",
    "expected": 50,
    "unit": "%"
  },
  {
    "id": "c62",
    "title": "Stroke speed",
    "expected": 10,
    "unit": "mm/s"
  },
  {
    "id": "c63",
    "title": "Vertical cylindrical tank volume",
    "expected": 9.42477796076938,
    "unit": "m³"
  },
  {
    "id": "c64",
    "title": "Horizontal cylinder liquid volume",
    "expected": 7.853981633974483,
    "unit": "m³"
  },
  {
    "id": "c65",
    "title": "Spherical tank liquid volume",
    "expected": 16.755160819145562,
    "unit": "m³"
  },
  {
    "id": "c66",
    "title": "Liquid mass in tank",
    "expected": 8000,
    "unit": "kg"
  },
  {
    "id": "c67",
    "title": "RPM → frequency",
    "expected": 50,
    "unit": "Hz"
  },
  {
    "id": "c68",
    "title": "Frequency → RPM",
    "expected": 3000,
    "unit": "rpm"
  },
  {
    "id": "c69",
    "title": "Velocity RMS → displacement peak-to-peak",
    "expected": 36.012652646284245,
    "unit": "µm p-p"
  },
  {
    "id": "c70",
    "title": "Acceleration RMS → velocity RMS",
    "expected": 3.1215536453442705,
    "unit": "mm/s RMS"
  },
  {
    "id": "c71",
    "title": "Gain ↔ proportional band",
    "expected": 2,
    "unit": "gain"
  },
  {
    "id": "c72",
    "title": "Gain → proportional band",
    "expected": 50,
    "unit": "%"
  },
  {
    "id": "c73",
    "title": "Integral time → repeats/min",
    "expected": 1,
    "unit": "repeats/min"
  },
  {
    "id": "c74",
    "title": "Density ↔ specific gravity",
    "expected": 0.85,
    "unit": "SG"
  },
  {
    "id": "c75",
    "title": "Linear interpolation",
    "expected": 50,
    "unit": "y units"
  },
  {
    "id": "c76",
    "title": "ppm → percent",
    "expected": 0.1,
    "unit": "%"
  },
  {
    "id": "c77",
    "title": "percent → ppm",
    "expected": 10000,
    "unit": "ppm"
  },
  {
    "id": "c78",
    "title": "pH → hydrogen ion activity",
    "expected": 1e-7,
    "unit": "relative activity"
  },
  {
    "id": "c79",
    "title": "Conductance → resistance",
    "expected": 1000,
    "unit": "Ω"
  }
];
const work=[
  {
    "id": "w1",
    "title": "DP level range — open / dry / wet leg"
  },
  {
    "id": "w2",
    "title": "Dual remote seal range"
  },
  {
    "id": "w3",
    "title": "Interface range — two liquids"
  },
  {
    "id": "w4",
    "title": "Transmitter 9-point As Found / As Left"
  },
  {
    "id": "w5",
    "title": "Control valve travel — 9-point stroke report"
  },
  {
    "id": "w6",
    "title": "4–20 mA loop — worst-case voltage budget"
  },
  {
    "id": "w7",
    "title": "DP flow — live scaling & density compensation"
  },
  {
    "id": "w8",
    "title": "Liquid valve Cv — 3 operating cases"
  },
  {
    "id": "w9",
    "title": "Horizontal tank — strapping table"
  },
  {
    "id": "w10",
    "title": "RTD Pt100/Pt1000 — resistance calibration table"
  },
  {
    "id": "w11",
    "title": "Thermocouple type K — CJC & calibration table"
  },
  {
    "id": "w12",
    "title": "Thermocouple type J — CJC & calibration table"
  },
  {
    "id": "w13",
    "title": "Thermocouple type T — CJC & calibration table"
  },
  {
    "id": "w14",
    "title": "Thermocouple type E — CJC & calibration table"
  },
  {
    "id": "w15",
    "title": "Thermocouple type N — CJC & calibration table"
  },
  {
    "id": "w16",
    "title": "Thermocouple type R — CJC & calibration table"
  },
  {
    "id": "w17",
    "title": "Thermocouple type S — CJC & calibration table"
  },
  {
    "id": "w18",
    "title": "Thermocouple type B — CJC & calibration table"
  },
  {
    "id": "w19",
    "title": "FOUNDATION Fieldbus H1 — multi-node power budget"
  },
  {
    "id": "w20",
    "title": "Orifice plate — DP mass & volume flow"
  },
  {
    "id": "w21",
    "title": "Gas flow — actual / reference with Z factor"
  },
  {
    "id": "w22",
    "title": "Measurement uncertainty — RSS budget"
  },
  {
    "id": "w23",
    "title": "Pneumatic actuator — spring bench set estimate"
  },
  {
    "id": "w24",
    "title": "Radar level — reference distance & blind zone"
  },
  {
    "id": "w25",
    "title": "Displacer — level / interface equivalent weights"
  },
  {
    "id": "w26",
    "title": "Process response — FOPDT diagnostic model"
  },
  {
    "id": "w27",
    "title": "pH electrode — two-buffer slope and offset"
  },
  {
    "id": "w28",
    "title": "Conductivity — cell constant and temperature correction"
  },
  {
    "id": "w29",
    "title": "Sample transport — ideal residence time"
  },
  {
    "id": "w30",
    "title": "Proximity probe — gap and displacement from calibrated slope"
  },
  {
    "id": "w31",
    "title": "Vibration — single-frequency displacement / velocity / acceleration"
  },
  {
    "id": "w32",
    "title": "Speed sensor — pulse frequency and shaft speed"
  },
  {
    "id": "w33",
    "title": "Load cell — excitation, mV and gross/net estimate"
  },
  {
    "id": "w34",
    "title": "Moisture — pressure dew point basis estimate"
  },
  {
    "id": "w35",
    "title": "Control loop — recorded error and output utilization"
  },
  {
    "id": "w36",
    "title": "DP level — two-snapshot reference-head discrepancy"
  },
  {
    "id": "w37",
    "title": "Signal chain — reference / transmitter / current / DCS comparison"
  },
  {
    "id": "w38",
    "title": "Control valve — recorded command and travel discrepancy"
  },
  {"id":"w39","title":"Compressor — absolute suction and discharge pressure ratio"},
  {"id":"w40","title":"Keyphasor — 1X vibration phase from peak time delay"}
];
const near=(actual,expected,context)=>assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=Math.max(1e-12,Math.abs(expected)*2e-7),context+': '+actual+' expected '+expected);
(async()=>{
 const html=await fs.readFile('index.html','utf8');const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];const {C,F,ARCHIVED_CATALOG_IDS}=new Function(source.slice(0,source.indexOf('const icons='))+'return {C,F,ARCHIVED_CATALOG_IDS};')();const publicQuick=quick.filter(c=>!ARCHIVED_CATALOG_IDS.has(c.id));assert.equal(publicQuick.length,46);for(const q of quick){const i=C.findIndex(c=>c.id===q.id);assert.ok(i>=0,q.id);near(F[i](...C[i].fields.map(f=>f.value)),q.expected,q.id+' legacy formula');}const browser=await chromium.launch({headless:true});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
  const open=async title=>{await page.locator('#q').fill(title);await page.locator('.entry').filter({has:page.getByText(title,{exact:true})}).first().click();};
  const result=async()=> (await page.locator('#result').innerText()).replace(/,/g,'');
  const button=name=>page.getByRole('button',{name,exact:true});
  const readQuick=async c=>{const raw=await result();assert.ok(raw.trim()&&raw!=='—',c.id+' missing result');near(Number(raw),c.expected,c.id);};
  const metric=async label=>{const m=page.locator('.metrics .metric').filter({has:page.getByText(label,{exact:true})});return Number(await m.locator('strong').innerText());};
  const checkWork=async w=>{assert.ok(await page.locator('.metrics .metric').count()>0,w.id+' no metrics');assert.ok(await page.locator('.worktable tbody tr').count()>0,w.id+' no rows');assert.ok(await button('Export CSV').isEnabled(),w.id+' export disabled');assert.doesNotMatch(await page.locator('.metrics').innerText(),/\b(?:NaN|Infinity)\b/,w.id);};
  const csv=async()=>{const pending=page.waitForEvent('download');await button('Export CSV').click();return fs.readFile(await (await pending).path(),'utf8');};
  for(const c of publicQuick){
   await open(c.title);await readQuick(c);
   await page.locator('#f0').fill('');assert.equal(await result(),'—',c.id);
   await button('Reset values').click();await readQuick(c);
   console.log('PASS quick reference/empty/reset '+c.id+' '+c.title);
  }
  for(const w of work){
   await open(w.title);await checkWork(w);
   const data=await csv();assert.ok(data.includes(w.title)&&data.includes('Inputs')&&data.includes('Results'),w.id+' CSV missing sections');
   assert.doesNotMatch(data,/\b(?:NaN|Infinity)\b/,w.id+' CSV invalid numeric value');
   await page.locator('#w0').fill('');assert.ok(await button('Export CSV').isDisabled(),w.id+' dirty export');
   await button('Calculate').click();assert.equal(await page.locator('.metrics .metric').count(),0,w.id+' blank result');
   await button('Reset').click();await checkWork(w);
   console.log('PASS workbench default/empty/reset/CSV '+w.id+' '+w.title);
  }
  await page.setViewportSize({width:390,height:844});
  for(const c of [...publicQuick,...work]){
   await open(c.title);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),c.id+' horizontal page overflow');
   if(c.id.startsWith('c'))await readQuick(c);else await checkWork(c);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS all 79 underlying quick numerical reference vectors, 46 public quick and 40 public workbench browser/CSV checks, 86 mobile and reset/empty cases. Workbench numerical references remain in focused suites; not independent engineering certification.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
