import { blend, contrast, ensureContrast, parseColor, toCSS } from "./color";
import { measureBackground, watchTheme } from "./theme";

/**
 * Keeps coloured text readable where saved content is shown outside the editor, and follows theme changes.
 * Returns a function that stops and restores the original colours.
 */
export function adaptContentColors(element: HTMLElement): () => void {
  const changed = new Map<HTMLElement, string | null>();
  const restore = () => {
    for (const [target, style] of changed) {
      if (style === null) target.removeAttribute("style");
      else target.setAttribute("style", style);
    }
    changed.clear();
  };
  const adapt = () => {
    restore();
    for (const target of element.querySelectorAll<HTMLElement>("[style*='color'], [style*='color'] a")) {
      const background = measureBackground(target);
      const color = parseColor(getComputedStyle(target).color);
      if (!color) continue;
      const shown = blend(color, background);
      if (contrast(shown, background) >= 4.5) continue;
      changed.set(target, target.getAttribute("style"));
      target.style.color = toCSS(ensureContrast(shown, background));
    }
  };
  adapt();
  const stop = watchTheme(element, adapt);
  return () => {
    stop();
    restore();
  };
}
