# V2.7 calculator selector inventory
Baseline 705d0ccdb5ba13a9833c3c696d1c072602a08695. Static inventory from index.html: 79 quick calculators + 38 workbenches = 117. 65 existing selector mappings (including second Object.assign and special cases), not a new engineering validation of every formula.
 
## Previously unmapped 52
- 2 added in this branch: c6, c7 — V/mV/kV input; preserve arbitrary engineering-unit ranges and result.
- 19 fixed conversions or dimensionless functions, retain explicit semantics: c18,c19,c20,c21,c22,c32,c33,c40,c41,c42,c56,c57,c67,c68,c71,c72,c76,c77,c78. Some are dimensional but intentionally fixed source/target; do not silently change named conversion.
- 9 generic/same-dimension range calculations: c10,c11,c12,c13,c14,c15,c16,c17,c75. Need common dimension/quantity selection or explicit shared-unit labels; independent unit menus would be unsafe. Interpolation has separate x/y dimensions.
- 2 percent-only workbenches: w22,w38. No alternate physical unit needed.
- 2 editable/shared-basis workbenches: w4,w5. Preserve editable table semantics; w5 mm and degrees are different travel quantities.
- 18 dimensional/mixed workbenches: w19,w20,w21,w23,w24,w25,w26,w27,w28,w29,w30,w31,w32,w33,w34,w35,w36,w37. Require per-field, output and table/export mapping review. w21 retains actual/reference and absolute basis; w23 gauge basis; w34 absolute pressure; w26/w35/w37 mixed generic engineering quantities.
 
Total mapped by source after patch: 67/117; remaining 50 = 19+9+2+2+18. A selector mapping is not proof of end-to-end validation. Review 18 mixed workbenches in separate batches; confirm actual unit selectors, defaults, input bounds, outputs and logs/exports. No SG density equivalence without explicit reference density.
 
## New voltage scaling acceptance cases
c6: 1,3,5 V -> 0,50,100 EU at 0–100 range; 3000 mV and 0.003 kV -> 50 EU.
c7: 0,5,10 V -> 0,50,100 EU; 5000 mV and 0.005 kV -> 50 EU.
Both: V→mV→kV→V preserves input; equal LRV/URV rejected; arbitrary EU unchanged; reset restores V/default. These are required focused checks, not claimed executed by this document.
