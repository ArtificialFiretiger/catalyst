import type { ElementCategory } from '../types/game';

const CATEGORY_VISUAL_STYLE: Record<ElementCategory, string> = {
  Primordial: 'elemental fine art illustration, pure atmospheric lighting',
  Nature: 'cinematic nature illustration, organic textures, natural daylight',
  Energy: 'dynamic luminous energy art, dramatic contrast and rim lighting',
  Matter: 'tactile material study, crisp mineral and surface detail, studio lighting',
  Life: 'vivid botanical and wildlife illustration, rich organic detail',
  Cosmos: 'celestial space illustration, deep astronomical scale and starlight',
  Civilization: 'architectural and cultural concept art, warm editorial lighting',
  Tech: 'sleek industrial sci-fi concept art, precision metallic surfaces',
  Myth: 'mythological fantasy illustration, atmospheric chiaroscuro lighting',
  Concept: 'surreal editorial symbol illustration, minimalist refined composition',
};

export function buildImagePrompt(params: {
  name: string;
  category: ElementCategory;
  lore?: string;
  parents?: [string, string];
}): string {
  const style = CATEGORY_VISUAL_STYLE[params.category] ?? CATEGORY_VISUAL_STYLE.Concept;
  const originClause = params.parents
    ? `, formed from ${params.parents[0]} and ${params.parents[1]}`
    : '';
  const loreClause = params.lore?.trim() ? ` ${params.lore.trim()}` : '';
  return `Illustration of ${params.name}${originClause}.${loreClause} Art style: ${style}, centered focal subject, high detail, no text or watermarks.`;
}

function fallbackCopy(text: string): Promise<void> {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  return Promise.resolve();
}

export function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return fallbackCopy(text);
}
