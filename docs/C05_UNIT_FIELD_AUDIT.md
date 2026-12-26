# C05 engineering review — provisional unit field matrix

Internal audit only. The CSV enumerates every input and output selector group for 117 calculators. `keep`, `remove`, and `fixed` are provisional review actions, not applied changes; `add` remains available when a practical omitted unit is identified. A remove candidate means consolidate independent selectors only after functional, reference-basis, default and export acceptance. Separate output conventions may be justified. Fixed fields without a reviewed physical justification still need engineering review. The matrix is not final KPI acceptance. Existing focused regression suites and 38 independently specified numerical reference cases are required; external specialist A04 remains separate.

## Practical review batch — w1–w5, w7
- w1/w2: keep one length, density and differential-pressure group per worksheet; signed elevations are not magnitudes; zero LP density is allowed for dry/vent w1, not for liquid-filled remote seals. Consolidation candidates remain unimplemented until UI, reset, bounds and CSV regression. Preserve separate mA output convention.
- w3: shared lengths and density group, differential-pressure group; preserve heavy > light density, tap-spacing and offset sign. A separate mA output remains useful.
- w4: retain declared common engineering-unit basis (no guessed dimensional conversion), fixed percent-of-output-span tolerance and uncertainty, fixed transfer-function enumeration and mA result. 
- w5: retain one travel basis (mm OR degrees, not convertible), percent span tolerance and feedback; accept reversed endpoint orientation. 
- w7: share design/actual DP and density selectors, keep actual volumetric flow, mass flow and current distinct; no actual/reference or gauge/absolute substitution. Existing independent selectors remain pending consolidation tests.
- Added non-default reference, invalid-boundary, midpoint and offset-invariance assertions to the C05 numerical test. Pending exact-head CI. Six workbenches reviewed in this batch, not equivalent to full 117 engineering acceptance or implemented selector removals.
