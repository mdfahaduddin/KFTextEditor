// Checks for values that end up in saved HTML. Loading and commands both use them.

// Control characters, spaces and invisible characters, which browsers may ignore inside a scheme.
const invisible = /[\u0000-\u0020\u007f-\u00a0\u200b-\u200f\u2028-\u2029\u2060\ufeff]/g;
const cssKeywords = /^(inherit|initial|unset|revert|revert-layer|transparent|currentcolor|none)$/i;

function safeUrl(url: string, schemes: string[]): string | null {
  const bare = url.replace(invisible, "");
  if (!bare) return null;
  const scheme = /^([^/?#]*?):/.exec(bare)?.[1];
  return scheme === undefined || schemes.includes(scheme.toLowerCase()) ? url.trim() : null;
}

/** Keeps http, https, mailto, tel and relative URLs. */
export const safeLinkUrl = (url: string) => safeUrl(url, ["http", "https", "mailto", "tel"]);

/** Keeps http, https and relative URLs. */
export const safeImageUrl = (url: string) => safeUrl(url, ["http", "https"]);

export function safeColor(value: string): string | null {
  const color = value.trim();
  if (cssKeywords.test(color)) return null;
  return /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([\d\s.,%/+-]*(deg)?[\d\s.,%/+-]*\))$/i.test(color)
    ? color
    : null;
}

export function safeFontSize(value: string): string | null {
  const size = value.trim();
  return /^\d+(\.\d+)?(px|pt|em|rem|%)$/.test(size) ? size : null;
}

export function safeFontFamily(value: string): string | null {
  const family = value.trim();
  return /^[\p{L}\p{M}\p{N}\s,'"_-]+$/u.test(family) && !cssKeywords.test(family) ? family : null;
}
