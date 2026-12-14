export const PACK_LIMIT = 5;

export const GEAR = {
  rope: { name: 'Climber’s rope', glyph: 'r', weight: 2, use: 'safe crossing of cliff ledges' },
  crampons: { name: 'Crampons', glyph: 'c', weight: 2, use: 'steady footing on blue ice' },
  lantern: { name: 'Hooded lantern', glyph: 'l', weight: 1, use: 'reveals the dark cave passage' },
  oilskin: { name: 'Oilskin', glyph: 'o', weight: 2, use: 'shelters you on the storm shelf' },
  bell: { name: 'Bronze bell', glyph: 'b', weight: 1, use: 'frightens beasts before they strike' },
  herbs: { name: 'Bitter herbs', glyph: 'h', weight: 1, use: 'restore three hearts once' },
};

export const STARTING_GEAR = ['rope', 'crampons', 'lantern', 'oilskin', 'bell', 'herbs'];

export const GEAR_STASHES = [
  { region: 1, x: 12, y: 11, item: 'crampons' },
  { region: 2, x: 27, y: 10, item: 'lantern' },
  { region: 3, x: 11, y: 6, item: 'oilskin' },
  { region: 4, x: 27, y: 12, item: 'bell' },
  { region: 5, x: 12, y: 9, item: 'herbs' },
  { region: 6, x: 27, y: 6, item: 'rope' },
];

export function packWeight(pack) {
  return pack.reduce((weight, item) => weight + GEAR[item].weight, 0);
}

export function canCarry(pack, item) {
  return packWeight(pack) + GEAR[item].weight <= PACK_LIMIT;
}
