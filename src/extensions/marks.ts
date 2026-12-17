import { toggleMark } from "prosemirror-commands";
import type { MarkSpec, ParseRule } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import { commandItem } from "../ui/toolbar";
import type { Extension } from "../core/extension";

/** Skips a tag whose own style switches it off, as in the <b> Google Docs wraps around a copy. */
const tags = (...names: string[]): ParseRule[] =>
  names.map((tag) => ({
    tag,
    getAttrs: ({ style }) => (/^(normal|400)$/.test(style.fontWeight || style.fontStyle) ? false : null),
  }));
const style = (name: string, pattern: RegExp): ParseRule => ({
  style: name,
  getAttrs: (value) => (pattern.test(value as string) ? null : false),
});
/** Lets inner HTML switch a mark off. */
const clear = (name: string, value: string, mark: string): ParseRule => ({
  style: `${name}=${value}`,
  clearMark: (m) => m.type.name === mark,
});
const mark = (tag: string, parseDOM: ParseRule[], rest: Partial<MarkSpec> = {}): MarkSpec => ({
  parseDOM: [...tags(tag), ...parseDOM],
  toDOM: () => [tag, 0],
  ...rest,
});

export function marks(): Extension {
  const specs: Record<string, MarkSpec> = {
    bold: mark("strong", [
      ...tags("b"),
      clear("font-weight", "normal", "bold"),
      clear("font-weight", "400", "bold"),
      style("font-weight", /^(bold|bolder|[6-9]\d\d)$/),
    ]),
    italic: mark("em", [...tags("i"), clear("font-style", "normal", "italic"), style("font-style", /^italic$/)]),
    underline: mark("u", [style("text-decoration", /\bunderline\b/), style("text-decoration-line", /\bunderline\b/)]),
    strike: mark("s", [
      ...tags("del", "strike"),
      style("text-decoration", /\bline-through\b/),
      style("text-decoration-line", /\bline-through\b/),
    ]),
    subscript: mark("sub", [], { excludes: "subscript superscript" }),
    superscript: mark("sup", [], { excludes: "subscript superscript" }),
    code: mark("code", [], {
      code: true,
      excludes: "code bold italic underline strike subscript superscript textColor highlight fontFamily fontSize",
    }),
  };

  return {
    name: "marks",
    marks: specs,
    toolbar: [
      ...(
        [
          ["bold", "toggleBold", "Mod-B"],
          ["italic", "toggleItalic", "Mod-I"],
          ["underline", "toggleUnderline", "Mod-U"],
          ["strike", "toggleStrike", "Mod-Shift-X"],
          ["code", "toggleCode", "Mod-E"],
          ["subscript", "toggleSubscript", "Mod-,"],
          ["superscript", "toggleSuperscript", "Mod-."],
        ] as const
      ).map(([name, command, shortcut]) =>
        commandItem(name, command, { shortcut, isActive: (editor) => editor.isActive(name) })),
      commandItem("clearFormatting", "clearFormatting", { shortcut: "Mod-\\" }),
    ],
    commands: ({ schema }) => ({
      toggleBold: () => toggleMark(schema.marks.bold),
      toggleItalic: () => toggleMark(schema.marks.italic),
      toggleUnderline: () => toggleMark(schema.marks.underline),
      toggleStrike: () => toggleMark(schema.marks.strike),
      toggleSubscript: () => toggleMark(schema.marks.subscript),
      toggleSuperscript: () => toggleMark(schema.marks.superscript),
      toggleCode: () => toggleMark(schema.marks.code),
      clearFormatting: () => clearFormatting,
    }),
    keys: ({ schema }) => ({
      "Mod-b": toggleMark(schema.marks.bold),
      "Mod-i": toggleMark(schema.marks.italic),
      "Mod-u": toggleMark(schema.marks.underline),
      "Mod-Shift-x": toggleMark(schema.marks.strike),
      "Mod-,": toggleMark(schema.marks.subscript),
      "Mod-.": toggleMark(schema.marks.superscript),
      "Mod-e": toggleMark(schema.marks.code),
      "Mod-\\": clearFormatting,
    }),
  };
}

/** Removes every mark except links. */
const clearFormatting: Command = (state, dispatch) => {
  const { tr, selection, schema } = state;
  for (const type of Object.values(schema.marks)) {
    if (type.name === "link") continue;
    if (selection.empty) tr.removeStoredMark(type);
    else for (const { $from, $to } of selection.ranges) tr.removeMark($from.pos, $to.pos, type);
  }
  dispatch?.(tr);
  return true;
};
