import { CellSelection } from "prosemirror-tables";
import { adaptContentColors } from "../../src/core/adapt-content";
import { ctrlA, make, select, selectAll, type } from "./helpers";

const row = (...cells: string[]) => `<tr>${cells.map((c) => `<td><p>${c}</p></td>`).join("")}</tr>`;
const table = (...rows: string[]) => `<table><tbody>${rows.join("")}</tbody></table>`;
const ab = table(row("a", "b"), row("c", "d"));
const roundTrip = (content: string) => make({ content }).editor.getHTML();
type E = ReturnType<typeof make>["editor"];

/** Selects the cells from the one holding `from` to the one holding `to`. */
function selectCells(editor: E, from: string, to: string) {
  const { state } = editor.view;
  const find = (text: string) => {
    let found = -1;
    state.doc.descendants((node, pos) => {
      if (/cell|header/.test(node.type.name) && node.textContent === text) found = pos;
    });
    return found;
  };
  editor.view.dispatch(state.tr.setSelection(CellSelection.create(state.doc, find(from), find(to))));
}
const press = (editor: E, key: string, rest: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, ...rest });
  return !!editor.view.someProp("handleKeyDown", (f) => f(editor.view, event));
};

describe("table HTML", () => {
  test.each([
    ab,
    '<table style="width: 300px;"><colgroup><col style="width: 100px;"><col style="width: 200px;"></colgroup><tbody><tr><th><p>a</p></th><th><p>b</p></th></tr></tbody></table>',
    '<table><colgroup><col><col style="width: 200px;"></colgroup><tbody><tr><td><p>a</p></td><td><p>b</p></td></tr></tbody></table>',
    '<table><tbody><tr><td colspan="2"><p>a</p></td></tr><tr><td rowspan="2"><p>b</p></td><td><p>c</p></td></tr><tr><td><p>d</p></td></tr></tbody></table>',
    '<table><tbody><tr><td style="background-color: pink;"><p>a</p></td></tr></tbody></table>',
    '<table style="width: 350px;"><colgroup><col style="width: 100px;"><col style="width: 50px;"><col style="width: 200px;"></colgroup><tbody><tr><td colspan="2"><p>a</p></td><td><p>b</p></td></tr><tr><td><p>c</p></td><td><p>d</p></td><td><p>e</p></td></tr></tbody></table>',
  ])("survives a reload: %s", (html) => expect(roundTrip(html)).toBe(html));

  test("reads tables from other editors", () => {
    expect(roundTrip("<figure class='table'><table><caption>Title</caption><thead><tr><th>a</th></tr></thead><tbody><tr><td>b</td></tr></tbody><tfoot><tr><td>c</td></tr></tfoot></table></figure>"))
      .toBe("<p>Title</p><table><tbody><tr><th><p>a</p></th></tr><tr><td><p>b</p></td></tr><tr><td><p>c</p></td></tr></tbody></table>");
    expect(roundTrip('<table><tr><td align="center" bgcolor="#ff0000">a</td><td style="text-align:right"><p>b</p></td></tr></table>'))
      .toBe('<table><tbody><tr><td style="background-color: rgb(255, 0, 0);"><p style="text-align: center;">a</p></td><td><p style="text-align: right;">b</p></td></tr></tbody></table>');
    expect(roundTrip('<table style="background: pink"><tr style="background-color: red"><td>a</td><td bgcolor="blue">b</td></tr><tr><td>c</td></tr></table>'))
      .toBe('<table><tbody><tr><td style="background-color: red;"><p>a</p></td><td style="background-color: blue;"><p>b</p></td></tr><tr><td style="background-color: pink;"><p>c</p></td><td><p></p></td></tr></tbody></table>');
    expect(roundTrip('<table><tr><td width="80">a</td><td style="width: 40px">b</td></tr><tr><td>c</td><td>d</td></tr></table>'))
      .toContain('<colgroup><col style="width: 80px;"><col style="width: 40px;"></colgroup>');
    expect(roundTrip('<figure class="table"><table><tr><td><img src="/a.png"></td></tr></table></figure>')).toContain("<table>");
    expect(roundTrip(`<ul><li>${ab}</li><li>x</li></ul>`)).toBe(`<ul><li><p></p>${ab}</li><li><p>x</p></li></ul>`);
  });
  test.each([
    "<table></table><p>x</p>",
    "<table><tr></tr></table><p>x</p>",
    "<table><tr><td>x</td></tr><tr><td>b</td><td>c</td><td>d</td></tr></table>",
    '<table><tr><td colspan="100000" rowspan="100000">x</td></tr><tr><td>b</td></tr></table>',
    '<table><tr><td colspan="abc" rowspan="0">x</td></tr></table>',
    '<table><tr><td rowspan="3">x</td><td rowspan="2" colspan="2">b</td></tr><tr><td colspan="3">c</td></tr></table>',
    '<table><tr><td style="background-color: url(javascript:x)" onclick="x">x</td></tr></table>',
    `<table><tr><td>x${ab}</td></tr></table>`,
  ])("a broken or odd table loads safely and then stays the same: %s", (html) => {
    const { editor } = make({ content: html });
    editor.view.state.doc.check();
    const saved = editor.getHTML();
    expect(saved).toContain("x");
    expect(saved).not.toMatch(/url|onclick/);
    expect(roundTrip(saved)).toBe(saved);
    type(editor, "!"); // nothing else changes with the first edit
    expect(editor.getHTML().replace("!", "")).toBe(saved);
  });
});

describe("table commands", () => {
  test("insertTable replaces an empty paragraph and puts the cursor in the first cell", () => {
    const { editor } = make();
    expect(editor.run("insertTable", { rows: 2, cols: 2, header: true })).toBe(true);
    type(editor, "x");
    expect(editor.getHTML()).toBe(
      "<table><tbody><tr><th><p>x</p></th><th><p></p></th></tr><tr><td><p></p></td><td><p></p></td></tr></tbody></table><p></p>");
    expect(editor.can("insertTable", { rows: 2, cols: 2 })).toBe(false); // not inside a table
  });
  test.each([null, {}, { rows: 0, cols: 2 }, { rows: 2.5, cols: 2 }, { rows: 1e9, cols: 2 }, { rows: "2", cols: 2 }])(
    "insertTable rejects %j", (args) => expect(make().editor.run("insertTable", args)).toBe(false));
  test("table commands are off outside a table and unknown colours are refused", () => {
    const { editor } = make({ content: "<p>a</p>" });
    for (const name of ["addRowBefore", "addRowAfter", "addColumnBefore", "addColumnAfter", "deleteRow", "deleteColumn", "deleteTable",
      "mergeCells", "splitCell", "toggleHeaderRow", "toggleHeaderColumn"]) expect(editor.can(name), name).toBe(false);
    const inside = make({ content: ab }).editor;
    expect(inside.run("setCellColor", "url(x)")).toBe(false);
  });
  test("rows and columns", () => {
    const { editor } = make({ content: ab });
    select(editor, "a");
    editor.run("addRowAfter");
    editor.run("addColumnBefore");
    expect(editor.getHTML()).toBe(table(row("", "a", "b"), row("", "", ""), row("", "c", "d")));
    editor.run("deleteColumn");
    expect(editor.getHTML()).toBe(table(row("", "b"), row("", ""), row("", "d")));
  });
  test("deleting every row or column deletes the table and leaves a place to type", () => {
    for (const command of ["deleteRow", "deleteColumn"]) {
      const { editor } = make({ content: ab });
      selectCells(editor, "a", "d");
      expect(editor.run(command)).toBe(true);
      expect(editor.getHTML()).toBe("");
      type(editor, "x");
      expect(editor.getHTML()).toBe("<p>x</p>");
    }
    const quoted = make({ content: `<blockquote>${ab}</blockquote>` }).editor;
    select(quoted, "a");
    quoted.run("deleteTable");
    quoted.view.state.doc.check();
  });
  test("merge and split keep all text", () => {
    const { editor } = make({ content: ab });
    selectCells(editor, "a", "b");
    editor.run("mergeCells");
    expect(editor.getHTML()).toBe(table('<tr><td colspan="2"><p>a</p><p>b</p></td></tr>', row("c", "d")));
    editor.run("splitCell");
    expect(editor.getHTML()).toContain("<p>a</p><p>b</p>");
    expect(editor.getHTML()).not.toContain("colspan");
  });
  test("cell colour on several cells, and off again", () => {
    const { editor } = make({ content: ab });
    selectCells(editor, "a", "b");
    editor.run("setCellColor", "pink");
    expect(editor.getHTML().match(/<td style="background-color: pink;">/g)).toHaveLength(2);
    expect(editor.blockValue("background")).toBe("pink");
    editor.run("setCellColor", null);
    expect(editor.getHTML()).toBe(ab);
  });
  test("header row turns on and off", () => {
    const { editor } = make({ content: ab });
    select(editor, "d");
    editor.run("toggleHeaderRow");
    expect(editor.getHTML().match(/<th>/g)).toHaveLength(2);
    editor.run("toggleHeaderRow");
    expect(editor.getHTML()).toBe(ab);
  });
  test("formatting works on all selected cells; lists and quotes are off", () => {
    const { editor } = make({ content: ab });
    selectCells(editor, "a", "c");
    editor.run("toggleBold");
    editor.run("setAlign", "center");
    editor.run("setHeading", 2);
    expect(editor.getHTML().match(/<h2 style="text-align: center;"><strong>/g)).toHaveLength(2);
    for (const name of ["toggleBulletList", "toggleChecklist", "toggleBlockquote"]) expect(editor.can(name)).toBe(false);
  });
  test("Tab goes through cells, adds a row at the end, and nests in a list first", () => {
    const { editor } = make({ content: ab });
    select(editor, "a");
    press(editor, "Tab");
    type(editor, "B");
    press(editor, "Tab", { shiftKey: true });
    type(editor, "A");
    select(editor, "d");
    press(editor, "Tab");
    type(editor, "new");
    expect(editor.getHTML()).toBe(table(row("A", "B"), row("c", "d"), row("new", "")));
    const list = make({ content: table("<tr><td><ul><li><p>a</p></li><li><p>b</p></li></ul></td></tr>") }).editor;
    select(list, "b", true);
    press(list, "Tab");
    expect(list.getHTML()).toContain("<li><p>a</p><ul>");
  });
});

describe("Ctrl+A with tables", () => {
  test.each([ab, `${ab}<p></p>`, `${ab}<p>z</p>`, `<p>z</p>${ab}`, `<p>z</p>${ab}<p></p>`])("%s", (content) => {
    const { editor } = make({ content });
    const plain = editor.getText();
    ctrlA(editor);
    editor.run("toggleBold");
    expect(editor.getHTML().match(/<strong>/g)).toHaveLength(plain.replace(/\s/g, "").length);
    editor.run("toggleBold"); // everything is still selected
    expect(editor.getHTML()).toBe(content);
    for (const [name, args] of [["setHeading", 1], ["setTextColor", "red"], ["setAlign", "right"], ["toggleBulletList"], ["toggleBlockquote"],
      ["toggleCodeBlock"], ["clearFormatting"], ["indent"], ["setParagraph"]] as const) {
      ctrlA(editor);
      editor.run(name, args);
      editor.view.state.doc.check();
      expect(editor.getText().replace(/\s/g, ""), name).toBe(plain.replace(/\s/g, ""));
      expect(editor.getHTML(), name).toContain("<table>");
    }
  });
});

describe("text on coloured cells stays readable", () => {
  const html = '<table><tbody><tr><td style="background-color: rgb(34, 34, 34);"><p>a</p></td><td><p>b</p></td></tr></tbody></table>';
  test("in the editor, without changing the HTML", () => {
    const { editor } = make({ content: html, theme: "light" });
    const spans = [...editor.view.dom.querySelectorAll<HTMLElement>("td span")].filter((s) => s.style.color);
    expect(spans.map((s) => s.textContent)).toEqual(["a"]);
    expect(editor.getHTML()).toBe(html);
  });
  test("on a page", () => {
    const element = document.createElement("div");
    element.innerHTML = html;
    element.style.color = "rgb(0, 0, 0)";
    document.body.append(element);
    const stop = adaptContentColors(element);
    const [first, second] = element.querySelectorAll("td");
    expect(first.style.color).not.toBe("");
    expect(second.style.color).toBe("");
    stop();
    expect(element.innerHTML).toBe(html);
  });
});

test("pasting cells fills the cells from the cursor on", () => {
  const { editor } = make({ content: ab });
  select(editor, "c");
  editor.view.pasteHTML("<table><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></table>", new Event("paste") as ClipboardEvent);
  expect(editor.getHTML()).toBe(table(row("a", "b"), row("1", "2"), row("3", "4")));
  selectAll(editor);
});
