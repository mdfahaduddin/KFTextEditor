import { chainCommands, newlineInCode } from "prosemirror-commands";
import { blockAttrs } from "../core/block-attrs";
import type { Extension } from "../core/extension";

export function base(): Extension {
  return {
    name: "base",
    nodes: {
      doc: { content: "block+" },
      paragraph: {
        attrs: blockAttrs.attrs,
        content: "inline*",
        group: "block",
        parseDOM: [{ tag: "p", getAttrs: blockAttrs.parse }],
        toDOM: (node) => ["p", blockAttrs.render(node), 0],
      },
      text: { group: "inline" },
      hard_break: {
        inline: true,
        group: "inline",
        selectable: false,
        linebreakReplacement: true, // becomes a line in a code block, and back
        parseDOM: [{ tag: "br" }],
        toDOM: () => ["br"],
        leafText: () => "\n",
      },
    },
    keys: ({ schema }) => ({
      "Shift-Enter": chainCommands(newlineInCode, (state, dispatch) => {
        if (state.selection.ranges.length > 1) return true; // it would delete the text of all selected table cells
        dispatch?.(state.tr.replaceSelectionWith(schema.nodes.hard_break.create()).scrollIntoView());
        return true;
      }),
    }),
  };
}
