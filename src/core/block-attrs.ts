import type { Attrs, Node } from "prosemirror-model";

export const alignments = ["left", "center", "right", "justify"];
export const lineHeights = ["1", "1.15", "1.5", "2", "2.5"];
export const maxIndent = 8;
const indentStep = 24;

const pick = (allowed: string[], value: string | null) => (value && allowed.includes(value) ? value : null);

/** Settings shared by paragraphs and headings. */
export const blockAttrs = {
  attrs: { align: { default: null }, lineHeight: { default: null }, indent: { default: 0 }, dir: { default: null } },

  parse(dom: HTMLElement): Attrs {
    const margin = /^(\d+(?:\.\d+)?)px$/.exec(dom.style.marginLeft)?.[1];
    return {
      align: pick(alignments, dom.style.textAlign || dom.getAttribute("align")),
      lineHeight: pick(lineHeights, dom.style.lineHeight),
      indent: margin ? Math.min(maxIndent, Math.round(Number(margin) / indentStep)) : 0,
      dir: pick(["ltr", "rtl"], dom.getAttribute("dir")?.toLowerCase() ?? null),
    };
  },

  /** HTML attributes for a node. Defaults are not written. */
  render({ attrs }: Node): Record<string, string> {
    const styles = [
      attrs.align && `text-align: ${attrs.align}`,
      attrs.lineHeight && `line-height: ${attrs.lineHeight}`,
      attrs.indent && `margin-left: ${attrs.indent * indentStep}px`,
    ].filter(Boolean);
    return { ...(styles.length && { style: styles.join("; ") }), ...(attrs.dir && { dir: attrs.dir }) };
  },

  /** The shared settings of a node, for carrying over to another block type. */
  keep: ({ attrs }: Node): Attrs =>
    Object.fromEntries(Object.keys(blockAttrs.attrs).filter((k) => k in attrs).map((k) => [k, attrs[k]])),
};
