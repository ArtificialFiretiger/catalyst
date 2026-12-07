import type { ElementCategory, ElementItem, RecipeRecord } from '../src/types/game';

export const PRIMORDIAL_ELEMENTS: ElementItem[] = [
  {
    id: 'primordial-water',
    name: 'Water',
    emoji: '💧',
    category: 'Primordial',
    lore: 'Fluid foundation of rivers, oceans, and quiet rain.',
    depth: 0,
    discoveredAt: '2026-01-01T00:00:00.000Z',
    discoveredBy: 'Origin',
  },
  {
    id: 'primordial-fire',
    name: 'Fire',
    emoji: '🔥',
    category: 'Primordial',
    lore: 'Restless spark of heat, light, and transformation.',
    depth: 0,
    discoveredAt: '2026-01-01T00:00:00.000Z',
    discoveredBy: 'Origin',
  },
  {
    id: 'primordial-earth',
    name: 'Earth',
    emoji: '🌍',
    category: 'Primordial',
    lore: 'Solid bedrock of mountains, soil, and ancient stone.',
    depth: 0,
    discoveredAt: '2026-01-01T00:00:00.000Z',
    discoveredBy: 'Origin',
  },
  {
    id: 'primordial-wind',
    name: 'Wind',
    emoji: '💨',
    category: 'Primordial',
    lore: 'Unseen current carrying seeds, storms, and whispers.',
    depth: 0,
    discoveredAt: '2026-01-01T00:00:00.000Z',
    discoveredBy: 'Origin',
  },
];

export function canonicalRecipeKey(a: string, b: string): string {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  return normA <= normB ? `${normA}::${normB}` : `${normB}::${normA}`;
}

interface SeedEntry {
  a: string;
  b: string;
  name: string;
  emoji: string;
  category: ElementCategory;
  lore: string;
}

const RAW_SEEDS: SeedEntry[] = [
  { a: 'Water', b: 'Fire', name: 'Steam', emoji: '♨️', category: 'Energy', lore: 'Vapor rising where flame meets tide.' },
  { a: 'Water', b: 'Earth', name: 'Mud', emoji: '🟤', category: 'Matter', lore: 'Soft earthen clay ready to be shaped.' },
  { a: 'Fire', b: 'Earth', name: 'Lava', emoji: '🌋', category: 'Energy', lore: 'Molten stone flowing from the deep crust.' },
  { a: 'Wind', b: 'Earth', name: 'Dust', emoji: '🌫️', category: 'Matter', lore: 'Fine mineral motes drifting on dry air.' },
  { a: 'Water', b: 'Wind', name: 'Wave', emoji: '🌊', category: 'Nature', lore: 'Rhythmic crest rolling across open water.' },
  { a: 'Fire', b: 'Wind', name: 'Smoke', emoji: '💨', category: 'Matter', lore: 'Dark ribbon trailing above dying embers.' },
  { a: 'Water', b: 'Water', name: 'Lake', emoji: '🏞️', category: 'Nature', lore: 'Still basin reflecting the sky above.' },
  { a: 'Fire', b: 'Fire', name: 'Inferno', emoji: '🔥', category: 'Energy', lore: 'Roaring heat that consumes everything near.' },
  { a: 'Earth', b: 'Earth', name: 'Mountain', emoji: '🏔️', category: 'Nature', lore: 'Stone peak pushed high above the clouds.' },
  { a: 'Wind', b: 'Wind', name: 'Gale', emoji: '🌬️', category: 'Nature', lore: 'Fierce gust bending trees and sails alike.' },
  { a: 'Lava', b: 'Water', name: 'Obsidian', emoji: '🪨', category: 'Matter', lore: 'Volcanic glass cooled in a single instant.' },
  { a: 'Lava', b: 'Wind', name: 'Stone', emoji: '🪨', category: 'Matter', lore: 'Hardened rock shaped by rushing air.' },
  { a: 'Mud', b: 'Fire', name: 'Brick', emoji: '🧱', category: 'Civilization', lore: 'Kiln-baked clay built to outlast centuries.' },
  { a: 'Mud', b: 'Wind', name: 'Clay', emoji: '🏺', category: 'Matter', lore: 'Sculptable earth awaiting a potter.' },
  { a: 'Steam', b: 'Earth', name: 'Geyser', emoji: '⛲', category: 'Nature', lore: 'Pressurized spring erupting into the sky.' },
  { a: 'Steam', b: 'Wind', name: 'Cloud', emoji: '☁️', category: 'Nature', lore: 'Drifting fleece of condensed sky moisture.' },
  { a: 'Cloud', b: 'Water', name: 'Rain', emoji: '🌧️', category: 'Nature', lore: 'Silver drops returning to thirsty soil.' },
  { a: 'Cloud', b: 'Fire', name: 'Lightning', emoji: '⚡', category: 'Energy', lore: 'Sudden arc splitting a darkened sky.' },
  { a: 'Rain', b: 'Earth', name: 'Plant', emoji: '🌱', category: 'Life', lore: 'First green shoot reaching for sunlight.' },
  { a: 'Plant', b: 'Water', name: 'Tree', emoji: '🌳', category: 'Life', lore: 'Deep-rooted spire of wood and leaves.' },
  { a: 'Plant', b: 'Earth', name: 'Forest', emoji: '🌲', category: 'Nature', lore: 'Living canopy humming with hidden life.' },
  { a: 'Plant', b: 'Fire', name: 'Ash', emoji: '🩶', category: 'Matter', lore: 'Pale mineral memory left after the blaze.' },
  { a: 'Plant', b: 'Wind', name: 'Seed', emoji: '🌰', category: 'Life', lore: 'Tiny vessel carrying an entire forest.' },
  { a: 'Stone', b: 'Wind', name: 'Sand', emoji: '🏖️', category: 'Matter', lore: 'Countless grains worn smooth by time.' },
  { a: 'Sand', b: 'Fire', name: 'Glass', emoji: '🪟', category: 'Matter', lore: 'Transparent crystal born from white-hot sand.' },
  { a: 'Sand', b: 'Water', name: 'Beach', emoji: '🏝️', category: 'Nature', lore: 'Warm shoreline kissed by steady tides.' },
  { a: 'Sand', b: 'Wind', name: 'Dune', emoji: '🏜️', category: 'Nature', lore: 'Shifting crest sculpted by desert gales.' },
  { a: 'Lightning', b: 'Water', name: 'Life', emoji: '🧬', category: 'Life', lore: 'Primordial spark awakening in warm seas.' },
  { a: 'Life', b: 'Earth', name: 'Human', emoji: '🧑', category: 'Life', lore: 'Curious maker of tools, stories, and cities.' },
  { a: 'Life', b: 'Water', name: 'Fish', emoji: '🐟', category: 'Life', lore: 'Swift swimmer gliding through deep currents.' },
  { a: 'Life', b: 'Wind', name: 'Bird', emoji: '🕊️', category: 'Life', lore: 'Feathered navigator of high thermals.' },
  { a: 'Human', b: 'Stone', name: 'Tool', emoji: '🔨', category: 'Civilization', lore: 'First shaped edge extending human hands.' },
  { a: 'Human', b: 'Fire', name: 'Forge', emoji: '⚒️', category: 'Civilization', lore: 'Glowing hearth where ore becomes alloy.' },
  { a: 'Human', b: 'Brick', name: 'House', emoji: '🏠', category: 'Civilization', lore: 'Warm shelter against storm and night.' },
  { a: 'House', b: 'House', name: 'Village', emoji: '🏘️', category: 'Civilization', lore: 'Shared hearths gathered along a road.' },
  { a: 'Village', b: 'Village', name: 'City', emoji: '🏙️', category: 'Civilization', lore: 'Bustling skyline of craft, trade, and ambition.' },
  { a: 'Stone', b: 'Fire', name: 'Metal', emoji: '⚙️', category: 'Matter', lore: 'Refined ore strong enough to hold an edge.' },
  { a: 'Metal', b: 'Lightning', name: 'Circuit', emoji: '🔌', category: 'Tech', lore: 'Guided path for swift electric thought.' },
  { a: 'Circuit', b: 'Glass', name: 'Computer', emoji: '💻', category: 'Tech', lore: 'Silicon logic illuminated behind glass.' },
  { a: 'Glass', b: 'Sand', name: 'Hourglass', emoji: '⏳', category: 'Concept', lore: 'Falling grains measuring quiet moments.' },
  { a: 'Hourglass', b: 'Cosmos', name: 'Time', emoji: '🕰️', category: 'Concept', lore: 'Unbroken river carrying every epoch forward.' },
  { a: 'Cloud', b: 'Mountain', name: 'Snow', emoji: '❄️', category: 'Nature', lore: 'Hexagonal frost drifting onto high peaks.' },
  { a: 'Snow', b: 'Snow', name: 'Glacier', emoji: '🧊', category: 'Nature', lore: 'Ancient river of compressed blue ice.' },
  { a: 'Inferno', b: 'Sky', name: 'Sun', emoji: '☀️', category: 'Cosmos', lore: 'Blazing star anchoring worlds in orbit.' },
  { a: 'Wind', b: 'Cloud', name: 'Sky', emoji: '🌤️', category: 'Nature', lore: 'Open expanse stretching past every horizon.' },
  { a: 'Sky', b: 'Fire', name: 'Sun', emoji: '☀️', category: 'Cosmos', lore: 'Blazing star anchoring worlds in orbit.' },
  { a: 'Sky', b: 'Stone', name: 'Moon', emoji: '🌙', category: 'Cosmos', lore: 'Pale satellite pulling silent ocean tides.' },
  { a: 'Sun', b: 'Moon', name: 'Eclipse', emoji: '🌑', category: 'Cosmos', lore: 'Brief alignment turning noon into twilight.' },
  { a: 'Sky', b: 'Lightning', name: 'Star', emoji: '⭐', category: 'Cosmos', lore: 'Distant furnace shining across light-years.' },
  { a: 'Star', b: 'Star', name: 'Galaxy', emoji: '🌌', category: 'Cosmos', lore: 'Spiral wheel of billions of suns.' },
  { a: 'Galaxy', b: 'Galaxy', name: 'Cosmos', emoji: '🪐', category: 'Cosmos', lore: 'All space, matter, and radiant expanse.' },
  { a: 'Human', b: 'Star', name: 'Astronaut', emoji: '🧑‍🚀', category: 'Tech', lore: 'Voyager stepping beyond Earth’s atmosphere.' },
  { a: 'Metal', b: 'Bird', name: 'Airplane', emoji: '✈️', category: 'Tech', lore: 'Riveted wings riding stratospheric winds.' },
  { a: 'Human', b: 'Plant', name: 'Paper', emoji: '📜', category: 'Civilization', lore: 'Pressed fibers holding memory in ink.' },
  { a: 'Paper', b: 'Paper', name: 'Book', emoji: '📖', category: 'Civilization', lore: 'Bound pages preserving ideas across ages.' },
  { a: 'Book', b: 'Lightning', name: 'Knowledge', emoji: '🧠', category: 'Concept', lore: 'Patterned insight linking cause and wonder.' },
  { a: 'Fire', b: 'Bird', name: 'Phoenix', emoji: '🐦‍🔥', category: 'Myth', lore: 'Immortal ember-wing reborn from ash.' },
  { a: 'Human', b: 'Fish', name: 'Mermaid', emoji: '🧜‍♀️', category: 'Myth', lore: 'Mythic songstress of reef and deep trench.' },
  { a: 'Fire', b: 'Lizard', name: 'Dragon', emoji: '🐉', category: 'Myth', lore: 'Winged sovereign breathing ancient flame.' },
  { a: 'Life', b: 'Sand', name: 'Lizard', emoji: '🦎', category: 'Life', lore: 'Sun-warmed reptile darting across warm stone.' },
  { a: 'Human', b: 'Knowledge', name: 'Philosophy', emoji: '🦉', category: 'Concept', lore: 'Quiet inquiry into why anything exists.' },
];

export function buildSeedRecipeMap(): Record<string, RecipeRecord> {
  const map: Record<string, RecipeRecord> = {};
  let index = 1;
  for (const entry of RAW_SEEDS) {
    const key = canonicalRecipeKey(entry.a, entry.b);
    if (!map[key]) {
      map[key] = {
        key,
        ingredientA: entry.a,
        ingredientB: entry.b,
        result: {
          name: entry.name,
          emoji: entry.emoji,
          category: entry.category,
          lore: entry.lore,
        },
        discoveredBy: 'Origin',
        discoveredAt: '2026-01-01T00:00:00.000Z',
        discoveryNumber: index++,
      };
    }
  }
  return map;
}
