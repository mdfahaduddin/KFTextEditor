// Rearranges HTML from other editors before it is read, so that it fits this editor's document structure.

const textBlock = "p, h1, h2, h3, h4, h5, h6";
const block = `${textBlock}, ul, ol, div, table, figure, blockquote, pre, hr, img, iframe`;

/** Many editors save an image inside a paragraph, which would stay behind, empty. */
function tidyImages(dom: ParentNode, document: Document): void {
  for (const paragraph of dom.querySelectorAll("p")) {
    if (!paragraph.querySelector("img") || paragraph.textContent!.trim()) continue;
    const figure = document.createElement("figure");
    figure.style.textAlign = paragraph.style.textAlign;
    figure.append(...paragraph.childNodes);
    paragraph.replaceWith(figure);
  }
}

/** List items start with text. Without it, the list would end at an item that starts with something else. */
function tidyListItems(dom: ParentNode, document: Document): void {
  for (const item of dom.querySelectorAll("li")) {
    if (item.firstElementChild?.matches(textBlock)) continue;
    const first = item.querySelector("img, iframe, table");
    if (!first) continue;
    const before = document.createRange();
    before.setStart(item, 0);
    before.setEndBefore(first);
    if (!before.toString().trim()) item.prepend(document.createElement("p"));
  }
}

const pixels = (element: HTMLElement) => {
  const width = element.style.width || element.getAttribute("width") || "";
  return /^\d+(\.\d+)?(px)?$/.test(width) ? Math.round(parseFloat(width)) : 0;
};

/** The width of each column, or 0, from the `<col>` elements or else the cells of the first row. */
function columnWidths(table: HTMLTableElement): number[] {
  const columns = [...table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col, :scope > col")];
  const fromColumns = columns.flatMap((col) => Array<number>(Math.min(col.span, 100)).fill(pixels(col)));
  if (fromColumns.some(Boolean)) return fromColumns;
  return [...(table.rows[0]?.cells ?? [])].flatMap((cell) =>
    cell.colSpan === 1 ? pixels(cell) : Array<number>(cell.colSpan).fill(0),
  );
}

function tidyTables(dom: ParentNode, document: Document): void {
  for (const table of dom.querySelectorAll("table")) {
    if (table.caption) {
      const text = document.createElement("p");
      text.append(...table.caption.childNodes);
      table.caption.remove();
      table.before(text);
    }
    for (const row of table.rows)
      for (const cell of row.cells) {
        // These properties are whole numbers whatever the attribute says. The limits keep a hostile table small.
        cell.setAttribute("colspan", String(Math.min(cell.colSpan, 100)));
        cell.setAttribute("rowspan", String(Math.min(Math.max(cell.rowSpan, 1), 1000)));
        alignCell(cell, document);
      }

    tidyBackgrounds(table);

    const widths = columnWidths(table);
    if (!widths.some(Boolean)) continue;
    /** For each column, the number of rows below that a cell above still covers. */
    const covered: number[] = [];
    for (const row of table.rows) {
      let column = 0;
      const taken = covered.map((left) => left > 0);
      covered.forEach((left, i) => (covered[i] = Math.max(left - 1, 0)));
      for (const cell of row.cells) {
        while (taken[column]) column++;
        const own = Array.from({ length: cell.colSpan }, (_, i) => widths[column + i] ?? 0);
        if (own.some(Boolean)) cell.setAttribute("data-colwidth", own.join(","));
        for (const _ of own) covered[column++] = cell.rowSpan - 1;
      }
    }
  }
}

/**
 * Moves backgrounds of the table and its rows to the cells, as `bgcolor`. Left in a style, they would be read as
 * highlighting of all the text inside.
 */
function tidyBackgrounds(table: HTMLTableElement): void {
  const take = (element: HTMLElement) => {
    const color = element.style.backgroundColor || element.getAttribute("bgcolor") || "";
    element.style.background = "";
    return color;
  };
  const ofTable = take(table);
  for (const row of table.rows) {
    const section = row.parentElement!;
    const ofRow = take(row) || (section === table ? "" : section.style.backgroundColor) || ofTable;
    for (const cell of row.cells) {
      const color = take(cell) || ofRow;
      if (color) cell.setAttribute("bgcolor", color);
    }
  }
  for (const section of table.children) (section as HTMLElement).style.background = "";
}

/** Here alignment belongs to the text in a cell, not to the cell. */
function alignCell(cell: HTMLTableCellElement, document: Document): void {
  const align = cell.style.textAlign || cell.getAttribute("align");
  if (!align) return;
  const children = [...cell.children] as HTMLElement[];
  if (!children.some((child) => child.matches(block))) {
    const text = document.createElement("p");
    text.style.textAlign = align;
    text.append(...cell.childNodes);
    cell.append(text);
  }
  for (const child of children) if (child.matches(textBlock)) child.style.textAlign ||= align;
}

export function tidy(dom: Node): void {
  const root = dom as HTMLElement;
  const document = root.ownerDocument;
  tidyImages(root, document);
  tidyListItems(root, document);
  tidyTables(root, document);
}
