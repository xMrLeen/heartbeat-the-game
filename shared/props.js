// Collision shapes for props. size = [x, y(up), z] in metres, origin at the bottom centre.
export const PROPS = {
  barrier: { size: [1.56, 1.11, .44], surface: 'concrete' }, barrel_a: { jmm: 0.9, size: [.56, .88, .56], round: 1, surface: 'sheet' },
  barrel_b: { jmm: 0.9, size: [.63, .93, .63], round: 1, surface: 'sheet' }, crate_wood: { jmm: 1.6, size: [.53, .46, 1.16], surface: 'wood' },
  crate_mil: { jmm: 1.3, size: [1.24, .46, .52], surface: 'wood' }, crate_green: { jmm: 1.1, size: [.8, .3, .46], surface: 'sheet' },
  ammo_box: { jmm: 3, size: [.09, .18, .26], surface: 'metal' }, car: { jmm: 0.45, size: [1.78, 1.35, 4.35], surface: 'sheet' },
  cement: { jmm: 7, size: [.46, .17, .69], surface: 'soft' }, wine: { jmm: 1.6, size: [.74, .87, .74], round: 1, surface: 'wood' }, table: { jmm: 1, size: [1.13, .8, .7], surface: 'wood' }, hydrant: { size: [.4, .8, .32], round: 1, surface: 'metal' },
  deadtree: { size: [3.05, .29, .28], surface: 'wood' }, utility: { jmm: 1.5, size: [.52, 1.12, .43], surface: 'sheet' }, basket: { jmm: .1, size: [.38, .12, .3], surface: 'soft' }, planter: { size: [.91, .42, .41], surface: 'concrete' },
  ladder: { size: null }, old_lamp: { size: null }, manhole: { size: null },
  tyre: { size: [.6, .6, .165], surface: 'soft' }, trash_can: { jmm: 0.7, size: [.6, .9, .55], round: 1, surface: 'sheet' },
  fence: { size: [1.95, 2.5, .04], surface: 'soft' }, street_lamp: { size: null }, wall_lamp: { size: null }, hang_lamp: { size: null },
  shutter: { jmm: 4, size: [1.08, 2.4, .1], surface: 'sheet' }, trashbag: { size: [.5, .5, .44], surface: 'soft' }, jerrycan: { jmm: 1.5, size: [.36, .5, .17], surface: 'sheet' },
  cardboard: { jmm: 0.2, size: [.39, .33, .5], surface: 'soft' }, propane: { jmm: 4, size: [.34, .55, .34], round: 1, surface: 'metal' },
  tool_cart: { jmm: 0.8, size: [1.27, .95, .75], surface: 'sheet' }, chair: { size: [.5, .45, .5], surface: 'soft' }, tool_chest: { jmm: 1.2, size: [.68, .4, .3], surface: 'sheet' },
};
