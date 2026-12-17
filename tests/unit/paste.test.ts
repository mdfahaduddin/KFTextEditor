import { readFileSync } from "node:fs";
import { make, select, selectAll, type } from "./helpers";

type E = ReturnType<typeof make>["editor"];
const sample = (name: string) => readFileSync(`tests/pasted/${name}.html`, "utf8");
const event = () => new Event("paste") as ClipboardEvent;
const pasteInto = (editor: E, html: string) => editor.view.pasteHTML(html, event());
function paste(html: string, content = ""): string {
  const { editor } = make({ content });
  pasteInto(editor, html);
  editor.view.state.doc.check();
  return editor.getHTML();
}
/** One paragraph of a Word list. */
const item = (text: string, marker: string, level = 1, list = 1) =>
  `<p class=MsoListParagraph style='margin-left:${level / 2}in;text-indent:-.25in;mso-list:l${list} level${level} lfo${list}'><![if !supportLists]><span style='mso-list:Ignore'>${marker}<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span><![endif]>${text}<o:p></o:p></p>`;
const word = (body: string) => `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta name=ProgId content=Word.Document></head><body><!--StartFragment-->${body}<!--EndFragment--></body></html>`;

describe("Word lists", () => {
  test("a second level that is numbered, then back, then a new list", () => {
    const html = word(item("a", "·") + item("b", "a)", 2) + item("c", "b)", 2) + item("d", "·") + item("e", "1.", 1, 2));
    expect(paste(html)).toBe(
      "<ul><li><p>a</p><ol><li><p>b</p></li><li><p>c</p></li></ol></li><li><p>d</p></li></ul><ol><li><p>e</p></li></ol>");
  });
  test("a list that starts deep or skips a level keeps all text in order", () => {
    const html = paste(word(item("a", "o", 3) + item("b", "·", 1) + item("c", "§", 4) + item("d", "o", 2)));
    expect(html.replace(/<[^>]+>/g, "")).toBe("abcd");
    expect(html).toMatch(/^<ul>.*<\/ul>$/);
  });
  test("lists in table cells", () => {
    expect(paste(word(`<table><tr><td>${item("a", "·")}${item("b", "·")}</td></tr></table>`))).toContain(
      "<td><ul><li><p>a</p></li><li><p>b</p></li></ul></td>");
  });
  test("a numbered heading stays a heading and keeps its number", () => {
    const html = "<h2 style='mso-list:l0 level2 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>1.2<span>&nbsp;&nbsp; </span></span><![endif]>Scope</h2>";
    expect(paste(word(html))).toBe("<h2>1.2 Scope</h2>");
  });
  test("Word on the web", () => {
    const part = (text: string, level: number) =>
      `<div class="ListContainerWrapper SCXW1"><ul class="BulletListStyle1" role="list"><li data-leveltext="" data-aria-level="${level}" class="OutlineElement"><p class="Paragraph"><span class="TextRun"><span class="NormalTextRun">${text}</span></span><span class="EOP" data-ccp-props="{}">&nbsp;</span></p></li></ul></div>`;
    expect(paste(part("a", 1) + part("b", 2) + part("c", 1))).toBe(
      "<ul><li><p>a</p><ul><li><p>b</p></li></ul></li><li><p>c</p></li></ul>");
  });
});

describe("web pages", () => {
  const ambient = "color: rgb(36, 41, 47); font-family: Segoe UI; font-size: 16px; font-style: normal; font-weight: 400; text-align: start; -webkit-text-stroke-width: 0px; background-color: rgb(255, 255, 255);";
  test("the look of the page stays behind, formatting comes along", () => {
    expect(paste(
      `<meta charset='utf-8'><h2 style="${ambient} font-size: 1.5em">T</h2><p style="${ambient}">a <strong>b</strong> <a href="https://x.y/" style="color: blue; background-color: transparent">c</a> <span style="color: red">d</span></p>`,
    )).toBe('<h2>T</h2><p>a <strong>b</strong> <a href="https://x.y/">c</a> <span style="color: red;">d</span></p>');
    expect(paste(`<span style="${ambient}">just text</span>`, "<p>x</p>")).toBe("<p>just textx</p>");
  });
  test("task lists", () => {
    expect(paste('<ul class="contains-task-list"><li><input type="checkbox" checked> a</li><li><input type="checkbox"> b</li></ul>'))
      .toBe('<ul class="kf-checklist"><li data-checked="true"><p>a</p></li><li data-checked="false"><p>b</p></li></ul>');
  });
  test("hidden and unsafe content is dropped", () => {
    expect(paste('<p>a<span style="display: none">b</span><script>x()</script><a href="javascript:x()" onclick="y()">c</a></p>')).toBe("<p>ac</p>");
  });
  test("non-breaking spaces from the browser become normal ones, a single one between words stays", () => {
    const { editor } = make();
    pasteInto(editor, "<p>a &nbsp;b 10&nbsp;kg</p>");
    expect(editor.getText()).toBe("a  b 10\u00a0kg");
  });
  test("LibreOffice font tags", () => {
    expect(paste('<p><font color="#c9211e"><font size="5">a</font></font></p>')).toBe(
      '<p><span style="color: rgb(201, 33, 30);"><span style="font-size: 24px;">a</span></span></p>');
  });
});

test("one spreadsheet cell pastes as text", () => {
  expect(paste('<google-sheets-html-origin><style>td {border: 1px solid #ccc;}</style><table data-sheets-root="1"><tbody><tr><td style="font-weight:bold;">5</td></tr></tbody></table>', "<p>x</p>"))
    .toBe("<p><strong>5</strong>x</p>");
});

test("a copy from this editor is not changed", () => {
  const content = '<h2><span style="font-size: 30px">T</span></h2><p><span style="color: #000000">a  b</span></p><table><tbody><tr><td><p>1</p></td></tr></tbody></table>';
  const { editor } = make({ content });
  selectAll(editor);
  const { dom } = editor.view.serializeForClipboard(editor.view.state.selection.content());
  expect(paste(dom.innerHTML)).toBe(editor.getHTML());
});

test("lists written directly inside lists are nested, on paste and on load", () => {
  const html = "<ul><li>a</li><ul><li>b</li></ul><li>c</li></ul>";
  const nested = "<ul><li><p>a</p><ul><li><p>b</p></li></ul></li><li><p>c</p></li></ul>";
  expect(make({ content: html }).editor.getHTML()).toBe(nested);
  expect(paste(html)).toBe(nested);
});

test("paste works inside lists, cells, code and over a selection, and undo takes it back", () => {
  for (const content of ["<ul><li><p>here</p></li></ul>", "<table><tbody><tr><td><p>here</p></td></tr></tbody></table>", "<pre><code>here</code></pre>", "<h2>here</h2>"]) {
    const { editor } = make({ content });
    select(editor, "here");
    pasteInto(editor, sample("word"));
    editor.view.state.doc.check();
    for (const text of ["report", "From Sylhet", "Pour", "Two", "End"]) expect(editor.getText()).toContain(text);
    editor.run("undo");
    expect(editor.getHTML()).toBe(content);
    type(editor, "x");
  }
});
