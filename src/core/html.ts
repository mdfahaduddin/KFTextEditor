import { DOMParser as ModelParser, DOMSerializer, Fragment, type Node, type Schema } from "prosemirror-model";

const ignored = ["script", "style", "title", "meta", "template", "noscript"];

export function isEmptyDocument(doc: Node): boolean {
  const first = doc.firstChild;
  return doc.childCount === 1 && first!.type.name === "paragraph" && first!.content.size === 0;
}

/** The parser for a schema, with rules that drop elements whose text must never show. */
export function modelParser(schema: Schema): ModelParser {
  return new ModelParser(schema, [
    ...ignored.map((tag) => ({ tag, ignore: true })),
    ...ModelParser.fromSchema(schema).rules,
  ]);
}

/**
 * Rewrites each run of spaces in normal text. HTML drops spaces at the edge of a line and merges repeated ones,
 * so those are saved with non-breaking spaces and read back as normal ones. A single non-breaking space between
 * words, as in "10 kg", was put there on purpose and stays.
 */
function mapSpaces(node: Node, write: (length: number, atStart: boolean, atEnd: boolean) => string): Node {
  if (node.isText || node.isLeaf || node.type.spec.code) return node;
  const children: Node[] = [];
  if (!node.inlineContent) {
    node.forEach((child) => children.push(mapSpaces(child, write)));
    return children.every((child, i) => child === node.child(i)) ? node : node.copy(Fragment.from(children));
  }

  let text = "";
  node.forEach((child) => {
    text += child.isText ? child.text : (child.type.name === "hard_break" ? "\n" : "￼").repeat(child.nodeSize);
  });
  const mapped = text.replace(/[  ]+/g, (run, at: number) => {
    const atStart = at === 0 || text[at - 1] === "\n";
    const end = at + run.length;
    const atEnd = end === text.length || text[end] === "\n";
    return run === " " && !atStart && !atEnd ? run : write(run.length, atStart, atEnd);
  });
  if (mapped === text) return node;
  node.forEach((child, offset) =>
    children.push(
      child.isText ? child.type.schema.text(mapped.slice(offset, offset + child.nodeSize), child.marks) : child,
    ),
  );
  return node.copy(Fragment.from(children));
}

const readSpaces = (doc: Node) => mapSpaces(doc, (length) => " ".repeat(length));
const writeSpaces = (doc: Node) =>
  mapSpaces(doc, (length, atStart, atEnd) =>
    Array.from({ length }, (_, i) =>
      i % 2 === (atStart ? 0 : 1) || (atEnd && i === length - 1) ? " " : " ").join(""));

/** Parses in an inert document, so scripts and event attributes never run. */
export function parseHTML(html: string, schema: Schema): Node {
  const inert = new window.DOMParser().parseFromString(html, "text/html");
  // Many editors save an image inside a paragraph. Here it is a block, and the paragraph would stay behind, empty.
  for (const paragraph of inert.querySelectorAll("p")) {
    if (!paragraph.querySelector("img") || paragraph.textContent!.trim()) continue;
    const figure = inert.createElement("figure");
    figure.style.textAlign = paragraph.style.textAlign;
    figure.append(...paragraph.childNodes);
    paragraph.replaceWith(figure);
  }
  return readSpaces(modelParser(schema).parse(inert.body));
}

/** Returns "" for an empty document, so required-field checks work. */
export function serializeHTML(doc: Node): string {
  if (isEmptyDocument(doc)) return "";
  const target = document.implementation.createHTMLDocument("");
  const container = target.createElement("div");
  const { content } = writeSpaces(doc);
  container.append(DOMSerializer.fromSchema(doc.type.schema).serializeFragment(content, { document: target }));
  return container.innerHTML;
}
