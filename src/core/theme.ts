import { blend, parseColor, type RGB, type RGBA } from "./color";

/** "auto" follows the host app, however it sets its theme. */
export type Theme = "auto" | "light" | "dark";

const darkQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

/** The parent element, crossing shadow roots. */
function parentOf(element: Element): Element | null {
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

/** The page colour browsers draw when nothing sets a background. */
function pageColor(): RGB {
  const scheme = getComputedStyle(document.documentElement).colorScheme ?? "";
  const dark = scheme.includes("dark") && (!scheme.includes("light") || !!darkQuery()?.matches);
  return dark ? [18, 18, 18] : [255, 255, 255];
}

/** The colour really visible behind an element, blending translucent layers. */
export function measureBackground(element: Element): RGB {
  const layers: RGBA[] = [];
  for (let e: Element | null = element; e; e = parentOf(e)) {
    const { backgroundColor, backgroundImage } = getComputedStyle(e);
    // MUI lightens dark surfaces, such as dialogs, with a gradient between two equal colours.
    const overlay = /^linear-gradient\((.+\)), \1\)$/.exec(backgroundImage)?.[1];
    const tint = overlay && parseColor(overlay);
    if (tint) layers.push(tint);
    const color = parseColor(backgroundColor);
    if (color && color[3] > 0) layers.push(color);
    if (color && color[3] >= 1) break;
  }
  return layers.reduceRight<RGB>((below, layer) => blend(layer, below), pageColor());
}

/**
 * Calls `onChange` when the theme around an element may have changed. Reacts to mutations directly:
 * browsers pause animation frames in background pages, which would leave a stale theme.
 */
export function watchTheme(element: Element, onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  for (let e = parentOf(element); e; e = parentOf(e)) observer.observe(e, { attributes: true });
  const query = darkQuery();
  document.addEventListener("transitionend", onChange);
  query?.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    document.removeEventListener("transitionend", onChange);
    query?.removeEventListener("change", onChange);
  };
}
