import { blend, contrast, ensureContrast, parseColor, toCSS } from "./color";
import { measureBackground, watchTheme } from "./theme";

/**
 * Keeps coloured text readable where saved content is shown outside the editor, and follows theme changes.
 * Returns a function that stops and restores the original colours.
 */
export function adaptContentColors(element: HTMLElement): () => void {
  const changed = new Map<HTMLElement, string>();
  const restore = () => {
    for (const [target, color] of changed) target.style.color = color;
    changed.clear();
  };
  const adapt = () => {
    restore();
    for (const target of element.querySelectorAll<HTMLElement>("[style*='color']")) {
      const background = measureBackground(target);
      const color = parseColor(getComputedStyle(target).color);
      if (!color) continue;
      const shown = blend(color, background);
      if (contrast(shown, background) >= 4.5) continue;
      changed.set(target, target.style.color);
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
