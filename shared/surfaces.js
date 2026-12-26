// What a surface does to a bullet and how it sounds. `jmm` = energy lost per millimetre of material (J/mm).
// Corrugated sheet is modelled a few cm thick for solidity, so its value is per modelled millimetre.
export const SURFACES = {
  concrete: { jmm: 22, ricochet: .30, spall: 1, step: 'stone', color: [.55, .54, .51] },
  brick:    { jmm: 14, ricochet: .15, spall: 1, step: 'stone', color: [.50, .33, .25] },
  plaster:  { jmm: 4,  ricochet: .03, spall: 1, step: 'stone', color: [.72, .69, .63] },
  asphalt:  { jmm: 20, ricochet: .35, spall: 1, step: 'stone', color: [.25, .25, .25] },
  dirt:     { jmm: 9,  ricochet: .08, spall: 1, step: 'sand',  color: [.40, .34, .27] },
  wood:     { jmm: 3.2, ricochet: .04, spall: .5, step: 'wood', color: [.48, .37, .25] },
  sheet:    { jmm: 9,  ricochet: .12, spall: 0, step: 'metal', color: [.6, .6, .6] },
  metal:    { jmm: 250, ricochet: .45, spall: 0, step: 'metal', color: [.6, .6, .6] },
  flesh:    { jmm: 2.5, ricochet: 0, spall: 0, step: 'sand', color: [.3, .05, .04] },
  soft:     { jmm: 1.2, ricochet: 0, spall: 0, step: 'sand', color: [.35, .32, .28] },
};
// Render material -> physical surface, average albedo (used by the light bake).
export const MATERIALS = {
  concrete_a: { tex: 'concrete_wall_006', size: 3, surface: 'concrete', albedo: [.24, .21, .18] },
  concrete_b: { tex: 'concrete_wall_007', size: 3, surface: 'concrete', albedo: [.40, .37, .29] },
  plaster:    { tex: 'damaged_plaster', size: 3, surface: 'plaster', albedo: [.42, .36, .30] },
  brick:      { tex: 'factory_brick', size: 2.2, surface: 'brick', albedo: [.29, .20, .14] },
  asphalt:    { tex: 'asphalt_02', size: 4, surface: 'asphalt', albedo: [.13, .13, .12], wet: 1 },
  floor:      { tex: 'damaged_concrete_floor', size: 3.5, surface: 'concrete', albedo: [.17, .14, .11], wet: .55 },
  rubble:     { tex: 'concrete_debris', size: 2, surface: 'dirt', albedo: [.26, .23, .19] },
  sheet:      { tex: 'worn_corrugated_iron', size: 2.4, surface: 'sheet', albedo: [.36, .34, .33] },
  sheet_rust: { tex: 'rusty_metal_04', size: 2, surface: 'metal', albedo: [.17, .11, .09] },
  green:      { tex: 'green_metal_rust', size: 2, surface: 'sheet', albedo: [.09, .16, .08] },
  grate:      { tex: 'metal_grate_rusty', size: 1.2, surface: 'metal', albedo: [.24, .13, .08] },
  sand:       { tex: 'sandy_gravel_02', size: 3.2, surface: 'dirt', albedo: [.36, .27, .18], tint: [1.0, 1.28, 1.75] },
  adobe:      { tex: 'white_stucco_02', size: 3, surface: 'plaster', jmm: 9, albedo: [.42, .31, .20], tint: [1.0, .76, .50] },
  sandstone:  { tex: 'sandstone_blocks_05', size: 2.4, surface: 'concrete', albedo: [.41, .31, .22], tint: [.95, .92, .90] },
  clay:       { tex: 'clay_plaster', size: 3, surface: 'plaster', albedo: [.26, .18, .10], tint: [1.5, 1.7, 2.2] },
  cobble:     { tex: 'cobblestone_floor_04', size: 2.6, surface: 'concrete', albedo: [.20, .17, .12], tint: [.72, .78, .92], wet: .5 },
  mud:        { tex: 'brown_mud_dry', size: 3, surface: 'dirt', albedo: [.15, .10, .06], tint: [.85, .95, 1.2], wet: .8 },
  tiles:      { tex: 'clay_roof_tiles_02', size: 3, surface: 'brick', albedo: [.16, .07, .04], tint: [.55, .85, 1.3] },
  stucco:     { tex: 'white_stucco_02', size: 3, surface: 'plaster', jmm: 9, albedo: [.36, .34, .29], tint: [.85, .80, .72] },
  pavement:   { tex: 'pavement_02', size: 2.4, surface: 'concrete', albedo: [.16, .15, .14], tint: [.50, .66, .92], wet: 1, flood: .05 },
  asphalt_wet: { tex: 'asphalt_02', size: 4, surface: 'asphalt', albedo: [.10, .10, .095], wet: 1, flood: .11 },
  planks:     { tex: 'weathered_brown_planks', size: 2, surface: 'wood', albedo: [.25, .19, .14] },
};
