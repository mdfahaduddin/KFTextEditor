import { chainCommands, newlineInCode } from "prosemirror-commands";
import type { Extension } from "../core/extension";

export function base(): Extension {
  return {
    name: "base",
    nodes: {
      doc: { content: "block+" },
      paragraph: { content: "inline*", group: "block", parseDOM: [{ tag: "p" }], toDOM: () => ["p", 0] },
      text: { group: "inline" },
      hard_break: {
        inline: true,
        group: "inline",
        selectable: false,
        parseDOM: [{ tag: "br" }],
        toDOM: () => ["br"],
        leafText: () => "\n",
      },
    },
    keys: ({ schema }) => ({
      "Shift-Enter": chainCommands(newlineInCode, (state, dispatch) => {
        dispatch?.(state.tr.replaceSelectionWith(schema.nodes.hard_break.create()).scrollIntoView());
        return true;
      }),
    }),
  };
}
