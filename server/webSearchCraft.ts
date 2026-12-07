import type { ElementCategory } from '../src/types/game';

export interface CraftSynthesisResult {
  name: string;
  emoji: string;
  category: ElementCategory;
  lore: string;
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with',
  'by', 'from', 'as', 'is', 'was', 'are', 'be', 'do', 'does', 'did', 'can',
  'could', 'what', 'which', 'who', 'when', 'where', 'why', 'how', 'get', 'you',
  'if', 'combine', 'combined', 'one', 'two', 'still', 'new', 'first', 'time',
  'list', 'index', 'outline', 'history', 'youtube', 'wikipedia', 'also', 'may',
  'many', 'more', 'most', 'some', 'such', 'other', 'bars', 'caf', 'use', 'used',
]);

const EMOJI_RULES: Array<[RegExp, string]> = [
  [/\b(sun|solar|sunflower|sunlight|dawn|sunrise)\b/i, '☀️'],
  [/\b(moon|lunar|eclipse|crescent|europa|enceladus)\b/i, '🌙'],
  [/\b(star|starship|nebula|nova|galaxy|cosmos|constellation|pulsar)\b/i, '⭐'],
  [/\b(planet|mars|jupiter|saturn|venus|orbit|world)\b/i, '🪐'],
  [/\b(fire|flame|inferno|blaze|torch|ember|spark|burn|wildfire)\b/i, '🔥'],
  [/\b(volcano|lava|magma|eruption|caldera|fumarole|stratovolcano)\b/i, '🌋'],
  [/\b(water|ocean|sea|tide|wave|river|lake|torrent|flood|rain|dew)\b/i, '🌊'],
  [/\b(ice|snow|glacier|frost|blizzard|freeze|winter|hail)\b/i, '❄️'],
  [/\b(steam|vapor|fog|mist|cloud|smoke|geyser)\b/i, '☁️'],
  [/\b(lightning|thunder|bolt|electric|spark|storm|plasma|energy|volt)\b/i, '⚡'],
  [/\b(wind|gale|hurricane|tornado|cyclone|breeze|air|sky)\b/i, '💨'],
  [/\b(earth|mountain|hill|canyon|valley|island|continent|savanna|taiga)\b/i, '🏔️'],
  [/\b(rock|stone|mineral|crystal|gem|diamond|obsidian|stalactite|stalagmite|quartz)\b/i, '💎'],
  [/\b(sand|desert|dune|beach|glass|hourglass|sandglass)\b/i, '⏳'],
  [/\b(tree|forest|wood|jungle|oak|pine|sequoia|grove)\b/i, '🌳'],
  [/\b(flower|plant|leaf|seed|bloom|dahlia|rose|lotus|garden|herb)\b/i, '🌸'],
  [/\b(robot|android|cyborg|automaton|bot|doraemon|mecha)\b/i, '🤖'],
  [/\b(computer|software|code|circuit|chip|server|cyber|digital|network)\b/i, '💻'],
  [/\b(ship|rocket|spacecraft|starship|shuttle|vessel|boat|submarine)\b/i, '🚀'],
  [/\b(car|train|engine|wheel|machine|gear|airplane|jet|flight)\b/i, '⚙️'],
  [/\b(dragon|phoenix|griffin|hydra|wyvern|leviathan)\b/i, '🐉'],
  [/\b(magic|grimoire|spell|wizard|witch|potion|wand|alchemy|enchant)\b/i, '🪄'],
  [/\b(ghost|spirit|phantom|shadow|haunt|necronomicon|demon)\b/i, '👻'],
  [/\b(book|library|scroll|paper|tome|journal|encyclopedia|novel)\b/i, '📖'],
  [/\b(coffee|espresso|tea|cafe|brew|latte|roast)\b/i, '☕'],
  [/\b(food|bread|cake|cheese|pizza|soup|oven|honey|fruit)\b/i, '🍞'],
  [/\b(cat|kitten|feline|lion|tiger|panther)\b/i, '🐱'],
  [/\b(dog|wolf|fox|hound|canine)\b/i, '🐺'],
  [/\b(bird|eagle|owl|hawk|crow|feather|wing)\b/i, '🕊️'],
  [/\b(fish|whale|shark|dolphin|coral|octopus|mermaid)\b/i, '🐟'],
  [/\b(human|person|king|queen|knight|scientist|astronaut|hero)\b/i, '🧑'],
  [/\b(city|town|village|castle|tower|temple|house|bridge|pyramid)\b/i, '🏛️'],
  [/\b(music|song|melody|harmony|symphony|instrument|drum|guitar)\b/i, '🎵'],
  [/\b(sword|shield|armor|weapon|crown|spear|bow)\b/i, '⚔️'],
  [/\b(time|clock|epoch|era|century|eternity)\b/i, '🕰️'],
];

const CATEGORY_RULES: Array<[ElementCategory, RegExp]> = [
  ['Cosmos', /\b(star|sun|moon|planet|galaxy|nebula|cosmos|space|orbit|comet|asteroid|eclipse|lunar|solar|astronomy|universe)\b/i],
  ['Tech', /\b(robot|computer|machine|engine|circuit|software|digital|cyber|laser|rocket|starship|ship|aircraft|electronics|mechanical)\b/i],
  ['Myth', /\b(dragon|phoenix|magic|spell|grimoire|wizard|witch|myth|legend|demon|ghost|fairy|monster|alchemy|arcane|fictional)\b/i],
  ['Energy', /\b(fire|flame|lightning|thunder|electric|energy|heat|thermal|plasma|radiation|wave|power|blast|eruption)\b/i],
  ['Life', /\b(animal|plant|tree|flower|bird|fish|cat|dog|mammal|insect|organism|species|biology|botany|creature|forest|flora|fauna)\b/i],
  ['Nature', /\b(ocean|sea|river|lake|mountain|volcano|geyser|glacier|desert|savanna|taiga|island|weather|climate|rain|snow|wind|storm)\b/i],
  ['Matter', /\b(rock|stone|mineral|metal|crystal|glass|sand|clay|obsidian|stalactite|magma|lava|chemical|element|alloy|solid|liquid|gas)\b/i],
  ['Civilization', /\b(city|house|building|book|tool|art|music|food|coffee|drink|history|culture|war|weapon|kingdom|oven|craft)\b/i],
];

const CATEGORY_DEFAULT_EMOJI: Record<ElementCategory, string> = {
  Primordial: '✨',
  Nature: '🌿',
  Energy: '⚡',
  Matter: '🪨',
  Life: '🧬',
  Cosmos: '🪐',
  Civilization: '🏛️',
  Tech: '⚙️',
  Myth: '🪄',
  Concept: '💡',
};

interface WikiSearchEntry {
  title?: string;
  snippet?: string;
}

interface DatamuseEntry {
  word?: string;
  score?: number;
  tags?: string[];
  defs?: string[];
}

interface Candidate {
  name: string;
  score: number;
  snippet: string;
  source: 'wiki' | 'datamuse';
}

function cleanText(raw: string): string {
  return raw
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function isSimplePluralOf(candidateLower: string, targetLower: string): boolean {
  return (
    candidateLower === `${targetLower}s` ||
    candidateLower === `${targetLower}es` ||
    `${candidateLower}s` === targetLower
  );
}

function isGoodCandidate(name: string, a: string, b: string): boolean {
  if (!name) return false;
  const lower = name.toLowerCase();
  const aLower = a.trim().toLowerCase();
  const bLower = b.trim().toLowerCase();

  if (lower === aLower || lower === bLower) return false;
  if (isSimplePluralOf(lower, aLower) || isSimplePluralOf(lower, bLower)) return false;
  if (STOP_WORDS.has(lower)) return false;
  if (/\d{3,}/.test(name)) return false;
  if (/^(list|index|outline|timeline|category|portal|history|glossary) of /i.test(name)) {
    return false;
  }
  if (/(disambiguation|episode|album|film|song|bibliography|discography|season \d)/i.test(name)) {
    return false;
  }
  if (!/^[a-zA-Z][a-zA-Z0-9\s'-]{1,28}$/.test(name)) return false;

  const words = name.trim().split(/\s+/);
  if (words.length > 3) return false;
  if (words.every((w) => STOP_WORDS.has(w.toLowerCase()))) return false;

  return true;
}

function classifyCategory(name: string, contextText: string): ElementCategory {
  const combined = `${name} ${contextText}`;
  for (const [category, pattern] of CATEGORY_RULES) {
    if (pattern.test(combined)) {
      return category;
    }
  }
  return 'Concept';
}

function pickEmoji(name: string, contextText: string, category: ElementCategory): string {
  for (const [pattern, emoji] of EMOJI_RULES) {
    if (pattern.test(name)) {
      return emoji;
    }
  }
  for (const [pattern, emoji] of EMOJI_RULES) {
    if (pattern.test(contextText)) {
      return emoji;
    }
  }
  return CATEGORY_DEFAULT_EMOJI[category] ?? '✨';
}

function formatLore(rawSnippet: string, a: string, b: string): string {
  const cleaned = cleanText(rawSnippet)
    .replace(/^[a-z]+\t/i, '')
    .replace(/^[-–—:.\s]+/, '')
    .trim();

  if (!cleaned || cleaned.length < 12) {
    return `Discovered from web search results for ${a} + ${b}.`;
  }

  const firstSentenceMatch = cleaned.match(/^[^.!?]{12,130}[.!?]/);
  if (firstSentenceMatch) {
    return firstSentenceMatch[0].trim();
  }

  if (cleaned.length <= 130) {
    return cleaned.endsWith('.') ? cleaned : `${cleaned}.`;
  }

  return `${cleaned.slice(0, 124).replace(/\s+\S*$/, '')}...`;
}

async function fetchJsonWithTimeout<T>(url: string, headers?: Record<string, string>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchAndSelectElement(
  elementA: string,
  elementB: string,
): Promise<CraftSynthesisResult> {
  const a = elementA.trim();
  const b = elementB.trim();
  const sameInput = a.toLowerCase() === b.toLowerCase();

  const wikiHeaders = {
    'User-Agent': 'CatalystCraftGame/1.0 (https://catalyst-craft.local)',
  };

  // Run web searches in parallel:
  // 1) Natural question query ("what can you get if you combine X and Y")
  // 2) Co-occurrence query ("X" "Y" or broad concept query if X == Y)
  // 3) Datamuse semantic concept search for (X + Y)
  const phraseQuery = sameInput
    ? `what can you get if you combine ${a} and ${b}`
    : `what can you get if you combine ${a} and ${b}`;

  const pairQuery = sameInput ? `${a} phenomenon OR giant OR super` : `"${a}" "${b}"`;
  const datamuseUrl = sameInput
    ? `https://api.datamuse.com/words?ml=${encodeURIComponent(a)}&rel_gen=${encodeURIComponent(a)}&md=dp&max=16`
    : `https://api.datamuse.com/words?ml=${encodeURIComponent(`${a} ${b}`)}&md=dp&max=16`;

  const [wikiPhraseData, wikiPairData, datamuseData] = await Promise.all([
    fetchJsonWithTimeout<{ query?: { search?: WikiSearchEntry[] } }>(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(phraseQuery)}&format=json&srlimit=6`,
      wikiHeaders,
    ),
    fetchJsonWithTimeout<{ query?: { search?: WikiSearchEntry[] } }>(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(pairQuery)}&format=json&srlimit=10`,
      wikiHeaders,
    ),
    fetchJsonWithTimeout<DatamuseEntry[]>(datamuseUrl),
  ]);

  const candidates = new Map<string, Candidate>();
  const compoundAB = `${a}${b}`.toLowerCase().replace(/\s+/g, '');
  const compoundBA = `${b}${a}`.toLowerCase().replace(/\s+/g, '');

  const addCandidate = (
    rawName: string,
    baseScore: number,
    snippet: string,
    source: 'wiki' | 'datamuse',
  ) => {
    const cleaned = cleanText(rawName);
    if (!isGoodCandidate(cleaned, a, b)) return;

    const key = cleaned.toLowerCase();
    const wordCount = cleaned.split(/\s+/).length;
    let score = baseScore;

    if (key === compoundAB || key === compoundBA) {
      score += 120;
    }
    if (wordCount === 1) score += 18;
    else if (wordCount === 2) score += 10;

    // Slight penalty for generic trailing plurals like "bars" or ultra-short 2-3 char fragments
    if (cleaned.length <= 3) score -= 25;
    if (/[^s]s$/i.test(cleaned) && source === 'datamuse' && wordCount === 1) {
      score -= 16;
    }

    const existing = candidates.get(key);
    if (!existing || score > existing.score) {
      candidates.set(key, {
        name: toTitleCase(cleaned),
        score,
        snippet,
        source,
      });
    }
  };

  // Process Wikipedia co-occurrence search results
  const wikiPairResults = wikiPairData?.query?.search ?? [];
  wikiPairResults.forEach((item, idx) => {
    const title = cleanText(item.title ?? '');
    const snippet = cleanText(item.snippet ?? '');
    const lowerTitle = title.toLowerCase();
    const lowerSnippet = snippet.toLowerCase();

    const mentionsBoth =
      lowerSnippet.includes(a.toLowerCase()) && lowerSnippet.includes(b.toLowerCase());

    // If a title contains the exact compound word (e.g., "Common sunflower" -> "Sunflower"),
    // extract that compound as a candidate too!
    if (!sameInput) {
      if (lowerTitle.includes(compoundAB)) {
        addCandidate(compoundAB, 110 - idx * 3, snippet, 'wiki');
      } else if (lowerTitle.includes(compoundBA)) {
        addCandidate(compoundBA, 110 - idx * 3, snippet, 'wiki');
      }
    }

    addCandidate(title, (mentionsBoth ? 62 : 34) - idx * 3, snippet, 'wiki');
  });

  // Process Wikipedia "what can you get if you combine X and Y" results
  const wikiPhraseResults = wikiPhraseData?.query?.search ?? [];
  wikiPhraseResults.forEach((item, idx) => {
    const title = cleanText(item.title ?? '');
    const snippet = cleanText(item.snippet ?? '');
    const lowerSnippet = snippet.toLowerCase();

    if (lowerSnippet.includes(a.toLowerCase()) || lowerSnippet.includes(b.toLowerCase())) {
      addCandidate(title, 40 - idx * 3, snippet, 'wiki');
    }
  });

  // Process Datamuse semantic concept nouns
  const dmResults = Array.isArray(datamuseData) ? datamuseData : [];
  dmResults.forEach((item, idx) => {
    const word = item.word ?? '';
    const isNoun = Array.isArray(item.tags) && item.tags.includes('n');
    if (!isNoun) return;
    const def = Array.isArray(item.defs) && item.defs[0] ? item.defs[0] : '';
    addCandidate(word, 54 - idx * 2, def, 'datamuse');
  });

  // Fallback query if primary search yielded no clean candidates (e.g. X + X)
  if (candidates.size === 0) {
    const fallbackDm = await fetchJsonWithTimeout<DatamuseEntry[]>(
      `https://api.datamuse.com/words?ml=${encodeURIComponent(`${a} ${b}`)}&md=dp&max=12`,
    );
    (Array.isArray(fallbackDm) ? fallbackDm : []).forEach((item, idx) => {
      if (!item.word) return;
      const def = Array.isArray(item.defs) && item.defs[0] ? item.defs[0] : '';
      addCandidate(item.word, 35 - idx * 2, def, 'datamuse');
    });
  }

  const ranked = [...candidates.values()].sort((x, y) => y.score - x.score);
  const selected = ranked[0];

  if (!selected) {
    throw new Error(`No web search element found for ${a} + ${b}.`);
  }

  const category = classifyCategory(selected.name, selected.snippet);
  const emoji = pickEmoji(selected.name, selected.snippet, category);
  const lore = formatLore(selected.snippet, a, b);

  return {
    name: selected.name,
    emoji,
    category,
    lore,
  };
}
