export type UrlValidationResult =
  | { ok: true; url: string | undefined }
  | { ok: false; error: string };

export type ImageUrlValidationResult = UrlValidationResult;

function validateMediaUrl(raw: unknown, label: string): UrlValidationResult {
  if (raw === undefined || raw === null) {
    return { ok: true, url: undefined };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `${label} must be a string.` };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, url: undefined };
  }

  if (trimmed.length > 4096) {
    return { ok: false, error: `${label} must be 4096 characters or fewer.` };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Enter a valid URL starting with https:// or http://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: `Only https:// and http:// ${label.toLowerCase()}s are allowed.` };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: `${label}s cannot include embedded credentials.` };
  }

  return { ok: true, url: parsed.toString() };
}

export function validateImageUrl(raw: unknown): UrlValidationResult {
  return validateMediaUrl(raw, 'Image URL');
}

export function validateVideoUrl(raw: unknown): UrlValidationResult {
  return validateMediaUrl(raw, 'Video URL');
}

export function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) {
    return false;
  }
  const result = validateMediaUrl(value, 'URL');
  return result.ok && Boolean(result.url);
}

export type ResolvedVideoSource =
  | { kind: 'iframe'; embedUrl: string; provider: 'youtube' | 'vimeo' }
  | { kind: 'video'; src: string };

export function resolveVideoEmbed(value: unknown): ResolvedVideoSource | null {
  const result = validateVideoUrl(value);
  if (!result.ok || !result.url) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(result.url);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
      return {
        kind: 'iframe',
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const queryId = parsed.searchParams.get('v') ?? '';
    if (/^[A-Za-z0-9_-]{11}$/.test(queryId)) {
      return {
        kind: 'iframe',
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${queryId}`,
      };
    }
    const pathMatch = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
    if (pathMatch) {
      return {
        kind: 'iframe',
        provider: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${pathMatch[1]}`,
      };
    }
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vimeoMatch = parsed.pathname.match(/^\/(?:video\/)?(\d{4,15})(?:\/|$)/);
    if (vimeoMatch) {
      return {
        kind: 'iframe',
        provider: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      };
    }
  }

  return { kind: 'video', src: result.url };
}
