import { DOMParser as ModelParser, DOMSerializer, type Node, type Schema } from "prosemirror-model";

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

/** Parses in an inert document, so scripts and event attributes never run. */
export function parseHTML(html: string, schema: Schema): Node {
  const inert = new window.DOMParser().parseFromString(html, "text/html");
  return modelParser(schema).parse(inert.body);
}

/** Returns "" for an empty document, so required-field checks work. */
export function serializeHTML(doc: Node): string {
  if (isEmptyDocument(doc)) return "";
  const target = document.implementation.createHTMLDocument("");
  const container = target.createElement("div");
  container.append(DOMSerializer.fromSchema(doc.type.schema).serializeFragment(doc.content, { document: target }));
  return container.innerHTML;
}
