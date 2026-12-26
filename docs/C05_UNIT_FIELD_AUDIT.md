# C05 engineering review — provisional unit field matrix

Internal audit only. The CSV enumerates every input and output selector group for 117 calculators. `keep`, `remove`, and `fixed` are provisional review actions, not applied changes; `add` remains available when a practical omitted unit is identified. A remove candidate means consolidate independent selectors only after functional, reference-basis, default and export acceptance. Separate output conventions may be justified. Fixed fields without a reviewed physical justification still need engineering review. The matrix is not final KPI acceptance. Existing focused regression suites and 38 independently specified numerical reference cases are required; external specialist A04 remains separate.

## Practical review batch — w1–w5, w7
- w1/w2: keep one length, density and differential-pressure group per worksheet; signed elevations are not magnitudes; zero LP density is allowed for dry/vent w1, not for liquid-filled remote seals. Consolidation candidates remain unimplemented until UI, reset, bounds and CSV regression. Preserve separate mA output convention.
- w3: shared lengths and density group, differential-pressure group; preserve heavy > light density, tap-spacing and offset sign. A separate mA output remains useful.
- w4: retain declared common engineering-unit basis (no guessed dimensional conversion), fixed percent-of-output-span tolerance and uncertainty, fixed transfer-function enumeration and mA result. 
- w5: retain one travel basis (mm OR degrees, not convertible), percent span tolerance and feedback; accept reversed endpoint orientation. 
- w7: share design/actual DP and density selectors, keep actual volumetric flow, mass flow and current distinct; no actual/reference or gauge/absolute substitution. Existing independent selectors remain pending consolidation tests.
- Added non-default reference, invalid-boundary, midpoint and offset-invariance assertions to the C05 numerical test. Pending exact-head CI. Six workbenches reviewed in this batch, not equivalent to full 117 engineering acceptance or implemented selector removals.


## Second practical review batch — w6, w8–w10, w19–w33
- w6: one-way cable length and per-conductor resistance require the factor of two; keep V, Ω and mA distinct. Current must cover fault current where specified, not merely 20 mA nominal. The voltage budget does not establish HART impedance or hazardous-area compliance.
- w8: keep fluid property ratios fixed and use a common **absolute** pressure basis for vapor, critical, upstream and downstream pressures. Flow is actual volume; Cv and Kv are distinct results. Validate choked-limit calculation separately from flashing; preliminary estimate only.
- w9: one shared internal-diameter/length/height basis; separate density and actual volume/mass; fixed percent-height increment. Half-full and complementary volumes verified for a straight cylinder, not dished heads.
- w10: nominal Pt100/Pt1000 choice is a sensor type, not a unit conversion. Resistance and uncompensated lead resistance use the same Ω basis; temperatures share an absolute reading unit (not a temperature difference). Test Pt1000 nonzero lead correction and out-of-curve rejection.
- w19: trunk/spur resistance is loop Ω/km, not per-conductor; shared distance and current bases. Device count fixed integer; unloaded node cannot become worst device. DC budget does not establish bus communication/safety compliance.
- w20: shared bore and pipe ID basis; keep DP distinct from upstream absolute pressure, mass and actual volume outputs distinct, coefficients/ratios fixed. Square-root comparison assumes unchanged fluid properties and coefficients.
- w21: actual/reference pressures must be absolute; temperature inputs are readings, Z is dimensionless, mass conserved. Never label reference m³/h as actual m³/h or as a standard condition without the entered P/T/Z.
- w22: all uncertainties are percent span; k and count dimensionless. Coverage factor converts expanded/standard uncertainty; keep PASS/REVIEW/FAIL distinct and retain the guard-band decision.
- w23: area, spring-rate, force and travel are distinct; the pressure result is gauge. Friction band is an ideal estimate, not an OEM bench test or operating instruction.
- w24: reference-plane distances share length; percent level is fixed. Flag actual distance outside blind-zone/range even if extrapolated level can be calculated.
- w25: displacement volume, mass, and torque-arm length are distinct; density shares basis, load is force, not kg; use signed immersion-to-load relation.
- w26: controller output is fixed percent, PV is declared common EU, time is a duration; retain signed gain and separate dead time from time constant.
- w27: buffer/sample pH fixed; EMF shares mV; temperature is reading. Fit signed slope (negative is valid); preserve pH7 offset.
- w28: conductance is not conductivity; cell constant uses inverse length; sample/reference temperature readings share basis and coefficient is percent per degree. Keep reference and actual labels distinct.
- w29: tube inner diameter and physical length require correct mm/m basis, other swept volume and actual flow independent. Doubling actual flow halves ideal transit time.
- w30: preserve calibrated signed voltage slope and gap range; mm/µm/mil are length, not electrical units.
- w31: Hz and displacement peak-to-peak distinct from velocity RMS and acceleration RMS; no hidden peak/RMS substitution. Single-frequency sinusoid only.
- w32: Hz and rpm related through integer pulses/rev; fixed count; no direct unit substitution without pulse count.
- w33: matched cells in parallel share mV/V sensitivity and excitation V; summed load capacity, not summed output mV. Tare and gross/net use the same mass basis.
- Added independent numerical and adverse-condition assertions for 19 further workbenches (25 unique workbenches with previous six, not 25 fully accepted calculators). No production formula, default, selector, or export behavior changed. Existing selector consolidation proposals remain provisional until interactive UI/export and engineering acceptance. Independent specialist A04 remains open.


## Final advanced-workbench review batch — w11–w18 and w34–w38
- w11–w18: retain the 0-reference EMF/terminal EMF distinction. Each TC type has a separate reference function; reference-junction temperature and measured EMF are distinct physical inputs, not a direct unit conversion. Add independent NIST Monograph 175 Appendix B table checks with a nonzero reference junction, raw terminal EMF, inverse, midpoint table and invalid range. K/J/T/E/N/R/S at 40°C reference / 100°C hot; B at 50°C / 1000°C; T negative terminal example; restrict B low-temperature inversion. Source: https://nvlpubs.nist.gov/nistpubs/Legacy/MONO/nistmonograph175.pdf . Rounded reference data tolerance is not actual sensor accuracy.
- w34: both pressures are absolute; preserve the mole-fraction and partial-pressure bases, distinguish frost vs dew according to the approximation, reject unsupported inverse and impossible vapor fraction. Added non-equal pressure and round-trip checks.
- w35: normalize error by entered PV span; signed mean, absolute/RMS error, duration-integrated IAE and output saturation count are separate quantities. Confirm timestamps/interval and non-default span.
- w36: preserve signed elevations, reference-head offset, DP difference and residual sign; threshold applies independently to each snapshot. The discrepancy is evidence, not a diagnosis.
- w37: independent TX/DCS engineering ranges, measured current versus raw channel, display residual normalized by its respective span; never compare engineering values across bases as physical equality merely because numeric endpoints match.
- w38: command, positioner demand, feedback and independent travel stay separate; review differences in percentage points, not percent of the measured value. No movement or operating action implied.
- Added 13 further unique advanced workbench review/reference cases. All 38 workbenches now have additional independent field-basis and non-default numerical audit coverage across the three batches; existing 79 quick references and 117 browser/mobile/reset/empty tests remain required. Full engineering acceptance of every field/unit conversion and export remains provisional, and independent A04 certification remains open. No production formula or selector changed in this batch.
