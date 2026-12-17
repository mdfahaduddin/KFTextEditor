import type { Node } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { blend, contrast, ensureContrast, parseColor, toCSS, type RGB } from "../core/color";

export interface Surroundings {
  background: RGB;
  text: RGB;
}

/**
 * Shows coloured text in a readable shade when the theme makes the saved colour hard to see.
 * These are decorations, so the saved HTML keeps the original colours.
 */
export function readableColorsPlugin(get: () => Surroundings): Plugin {
  let last: { doc: Node; key: string; set: DecorationSet } | null = null;
  return new Plugin({
    props: {
      decorations({ doc, schema: { marks } }) {
        const { background, text } = get();
        const key = toCSS(background) + toCSS(text);
        if (last?.doc === doc && last.key === key) return last.set;

        const found: Decoration[] = [];
        doc.descendants((node, pos) => {
          if (!node.isText) return;
          const textColor = marks.textColor.isInSet(node.marks);
          const highlight = marks.highlight.isInSet(node.marks);
          if (!textColor && !highlight) return;
          const under = highlight && parseColor(highlight.attrs.value);
          const behind = under ? blend(under, background) : background;
          const own = textColor ? parseColor(textColor.attrs.value) : null;
          const color = own ? blend(own, behind) : text;
          if (contrast(color, behind) >= 4.5) return;
          const style = `color: ${toCSS(ensureContrast(color, behind))}`;
          found.push(Decoration.inline(pos, pos + node.nodeSize, { style }));
        });
        last = { doc, key, set: DecorationSet.create(doc, found) };
        return last.set;
      },
    },
  });
}
