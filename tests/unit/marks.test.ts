import { make, select, selectAll, type } from "./helpers";

const toggles: [string, string, string, string[]][] = [
  ["bold", "strong", "toggleBold", ["<b>x</b>", '<span style="font-weight: 700">x</span>']],
  ["italic", "em", "toggleItalic", ["<i>x</i>", '<span style="font-style: italic">x</span>']],
  ["underline", "u", "toggleUnderline", ['<span style="text-decoration: underline">x</span>']],
  ["strike", "s", "toggleStrike", ["<del>x</del>", "<strike>x</strike>", '<span style="text-decoration: line-through">x</span>']],
  ["subscript", "sub", "toggleSubscript", []],
  ["superscript", "sup", "toggleSuperscript", []],
  ["code", "code", "toggleCode", []],
];
for (const [mark, tag, command, alternatives] of toggles) {
  const saved = `<p><${tag}>x</${tag}></p>`;
  test(`${mark}: round trip and alternative input`, () => {
    for (const input of [saved, ...alternatives.map((a) => `<p>${a}</p>`)])
      expect(make({ content: input }).editor.getHTML()).toBe(saved);
  });
  test(`${mark}: command toggles`, () => {
    const { editor } = make({ content: "<p>x</p>" });
    selectAll(editor);
    expect(editor.isActive(mark)).toBe(false);
    expect(editor.run(command)).toBe(true);
    expect(editor.getHTML()).toBe(saved);
    expect(editor.isActive(mark)).toBe(true);
    editor.run(command);
    expect(editor.getHTML()).toBe("<p>x</p>");
  });
}

const values: [string, string, string, string, string[]][] = [
  ["textColor", "setTextColor", "red", '<span style="color: red;">x</span>', ['<font color="red">x</font>']],
  ["highlight", "setHighlight", "yellow", '<mark style="background-color: yellow;">x</mark>', ['<span style="background-color: yellow">x</span>']],
  ["fontFamily", "setFontFamily", "Arial", '<span style="font-family: Arial;">x</span>', ['<font face="Arial">x</font>']],
  ["fontSize", "setFontSize", "18px", '<span style="font-size: 18px;">x</span>', []],
];
for (const [mark, command, value, saved, alternatives] of values) {
  test(`${mark}: round trip and alternative input`, () => {
    for (const input of [saved, ...alternatives]) expect(make({ content: `<p>${input}</p>` }).editor.getHTML()).toBe(`<p>${saved}</p>`);
  });
  test(`${mark}: command sets, reports and removes`, () => {
    const { editor } = make({ content: "<p>x</p>" });
    selectAll(editor);
    expect(editor.run(command, value)).toBe(true);
    expect(editor.getHTML()).toBe(`<p>${saved}</p>`);
    expect(editor.markValue(mark)).toBe(value);
    editor.run(command, null);
    expect(editor.getHTML()).toBe("<p>x</p>");
  });
}

test("a set mark applies to the next typed text", () => {
  const { editor } = make();
  editor.run("toggleBold");
  editor.run("setTextColor", "red");
  type(editor, "a");
  expect(editor.getHTML()).toBe('<p><strong><span style="color: red;">a</span></strong></p>');
});
test("unsafe value returns false and changes nothing", () => {
  const { editor, calls } = make({ content: "<p>x</p>" });
  selectAll(editor);
  expect(editor.run("setTextColor", "url(x)")).toBe(false);
  expect(editor.run("setTextColor", 5)).toBe(false);
  expect(calls).toEqual([]);
});
test("unsafe styles in loaded HTML are dropped", () =>
  expect(make({ content: '<p><span style="color: var(--x); font-size: 5vw">x</span></p>' }).editor.getHTML()).toBe("<p>x</p>"));
test("Google Docs wrapper with normal weight is not bold", () =>
  expect(make({ content: '<b style="font-weight: normal"><p>x</p></b>' }).editor.getHTML()).toBe("<p>x</p>"));
test("subscript replaces superscript", () => {
  const { editor } = make({ content: "<p><sup>x</sup></p>" });
  selectAll(editor);
  editor.run("toggleSubscript");
  expect(editor.getHTML()).toBe("<p><sub>x</sub></p>");
});
test("markValue and isActive on a mixed selection", () => {
  const { editor } = make({ content: '<p><strong><span style="color: red">a</span></strong>b</p>' });
  selectAll(editor);
  expect(editor.markValue("textColor")).toBeNull();
  expect(editor.isActive("bold")).toBe(false);
  select(editor, "a");
  expect(editor.markValue("textColor")).toBe("red");
});
test("clearFormatting removes marks and keeps the text", () => {
  const { editor } = make({ content: '<p><strong><em><span style="color: red">x</span></em></strong></p>' });
  selectAll(editor);
  editor.run("clearFormatting");
  expect(editor.getHTML()).toBe("<p>x</p>");
});
