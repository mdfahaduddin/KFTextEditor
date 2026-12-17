import type { MarkSpec, MarkType, ParseRule } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import type { Extension, ExtensionCommand } from "../core/extension";
import { safeColor, safeFontFamily, safeFontSize } from "../core/safe";

type Check = (value: string) => string | null;

function valueMark(tag: string, property: string, check: Check, parseDOM: ParseRule[] = []): MarkSpec {
  return {
    attrs: { value: { validate: "string" } },
    parseDOM: [
      ...parseDOM,
      {
        style: property,
        getAttrs: (css) => {
          const value = check(css as string);
          return value !== null && { value };
        },
      },
    ],
    toDOM: (m) => [tag, { style: `${property}: ${m.attrs.value}` }, 0],
  };
}

const attribute = (tag: string, name: string, check: Check, fallback?: string): ParseRule => ({
  tag,
  getAttrs: (dom) => {
    const value = check(dom.getAttribute(name) ?? "") ?? fallback;
    return value !== undefined && { value };
  },
});

function setValue(type: MarkType, value: string | null): Command {
  return (state, dispatch) => {
    const { tr, selection } = state;
    const applies = selection.ranges.some(({ $from, $to }) => {
      let found = selection.empty && $from.parent.inlineContent && $from.parent.type.allowsMarkType(type);
      state.doc.nodesBetween($from.pos, $to.pos, (node) => {
        if (node.inlineContent && node.type.allowsMarkType(type)) found = true;
      });
      return found;
    });
    if (!applies) return false;
    if (selection.empty) {
      if (value === null) tr.removeStoredMark(type);
      else tr.addStoredMark(type.create({ value }));
    } else {
      for (const { $from, $to } of selection.ranges) {
        if (value === null) tr.removeMark($from.pos, $to.pos, type);
        else tr.addMark($from.pos, $to.pos, type.create({ value }));
      }
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

const command =
  (type: MarkType, check: Check): ExtensionCommand =>
  (args) => {
    const value = typeof args === "string" ? check(args) : null;
    return value === null && args !== null ? () => false : setValue(type, value);
  };

/** Colours, fonts and sizes. Each mark holds its CSS value in `value`. */
export function textStyle(): Extension {
  return {
    name: "textStyle",
    marks: {
      textColor: valueMark("span", "color", safeColor, [attribute("font[color]", "color", safeColor)]),
      highlight: valueMark("mark", "background-color", safeColor, [attribute("mark", "", () => null, "yellow")]),
      fontFamily: valueMark("span", "font-family", safeFontFamily, [attribute("font[face]", "face", safeFontFamily)]),
      fontSize: valueMark("span", "font-size", safeFontSize),
    },
    commands: ({ schema }) => ({
      setTextColor: command(schema.marks.textColor, safeColor),
      setHighlight: command(schema.marks.highlight, safeColor),
      setFontFamily: command(schema.marks.fontFamily, safeFontFamily),
      setFontSize: command(schema.marks.fontSize, safeFontSize),
    }),
  };
}
