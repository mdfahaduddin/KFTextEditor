import { EditorState } from "prosemirror-state";
import { ctrlA, make, select, selectAll, type } from "./helpers";

const nbsp = "\xa0";
const roundTrip = (content: string) => make({ content }).editor.getHTML();

test.each(["rgb(254, 202, 202)", "pink"])("highlight %s survives a reload", (color) => {
  const html = `<p><mark style="background-color: ${color};">x</mark></p>`;
  expect(roundTrip(html)).toBe(html);
});
test("a plain <mark> is yellow", () =>
  expect(roundTrip("<p><mark>x</mark></p>")).toBe('<p><mark style="background-color: yellow;">x</mark></p>'));

test("spaces survive a save and reload", () => {
  const { editor } = make();
  type(editor, "  indented   text ");
  const html = editor.getHTML();
  expect(html).toBe("<p>&nbsp; indented &nbsp; text&nbsp;</p>");
  const again = make({ content: html }).editor;
  expect(again.getText()).toBe("  indented   text ");
  expect(again.getHTML()).toBe(html);
});
test("spaces around line breaks and formatting survive", () => {
  const html = "<p>a&nbsp;<br>&nbsp;<strong>b&nbsp;</strong> c</p>";
  expect(make({ content: html }).editor.getText()).toBe("a \n b  c");
  expect(roundTrip(html)).toBe(roundTrip(roundTrip(html)));
});
test("a deliberate non-breaking space inside text is kept", () => {
  expect(make({ content: "<p>10&nbsp;kg</p>" }).editor.getText()).toBe(`10${nbsp}kg`);
  expect(roundTrip("<p>10&nbsp;kg</p>")).toBe("<p>10&nbsp;kg</p>");
});
test("spaces in code blocks are written as they are", () =>
  expect(roundTrip("<pre><code>  a  b </code></pre>")).toBe("<pre><code>  a  b </code></pre>"));

test("code block to paragraph and back keeps line breaks", () => {
  const { editor } = make({ content: "<pre><code>l1\nl2\nl3</code></pre>" });
  editor.run("toggleCodeBlock");
  expect(editor.getHTML()).toBe("<p>l1<br>l2<br>l3</p>");
  editor.run("toggleCodeBlock");
  expect(editor.getHTML()).toBe("<pre><code>l1\nl2\nl3</code></pre>");
});

describe("after Ctrl+A", () => {
  test("a list switches off and changes type", () => {
    const { editor } = make({ content: "<ul><li><p>a</p></li><li><p>b</p></li></ul>" });
    ctrlA(editor);
    expect(editor.run("toggleOrderedList")).toBe(true);
    expect(editor.getHTML()).toBe("<ol><li><p>a</p></li><li><p>b</p></li></ol>");
    ctrlA(editor);
    editor.run("toggleOrderedList");
    expect(editor.getHTML()).toBe("<p>a</p><p>b</p>");
  });
  test("quote and code block toggle off", () => {
    const { editor } = make({ content: "<p>a</p>" });
    for (const [command, html] of [["toggleBlockquote", "<blockquote><p>a</p></blockquote>"], ["toggleCodeBlock", "<pre><code>a</code></pre>"]]) {
      ctrlA(editor);
      editor.run(command);
      expect(editor.getHTML()).toBe(html);
      ctrlA(editor);
      editor.run(command);
      expect(editor.getHTML()).toBe("<p>a</p>");
    }
  });
  test("a link can be added", () => {
    const { editor } = make({ content: "<p>a</p>" });
    ctrlA(editor);
    expect(editor.run("setLink", { href: "/x" })).toBe(true);
    expect(editor.getHTML()).toBe('<p><a href="/x">a</a></p>');
  });
  test("indent does not add margins inside a list, and Tab stays in the editor", () => {
    const { editor } = make({ content: "<ul><li><p>a</p></li></ul>" });
    ctrlA(editor);
    editor.run("indent");
    expect(editor.getHTML()).toBe("<ul><li><p>a</p></li></ul>");
    const event = new KeyboardEvent("keydown", { key: "Tab" });
    expect(editor.view.someProp("handleKeyDown", (f) => f(editor.view, event))).toBe(true);
  });
  test("state queries describe the content", () => {
    const { editor } = make({ content: "<blockquote><p>a</p></blockquote>" });
    ctrlA(editor);
    expect(editor.isInside("blockquote")).toBe(true);
    expect(editor.blockType()).toBe("paragraph");
  });
});

test.each([
  "<ul><li><p>b</p></li></ul><p>a</p>",
  "<p>b</p><ul><li><p>a</p></li></ul>",
  "<ol><li><p>b</p></li></ol><ul><li><p>a</p></li></ul>",
])("a list button makes one flat list from %s", (content) => {
  const { editor } = make({ content });
  selectAll(editor);
  expect(editor.run("toggleBulletList")).toBe(true);
  expect(editor.getHTML()).toBe("<ul><li><p>b</p></li><li><p>a</p></li></ul>");
  editor.run("toggleBulletList");
  expect(editor.getHTML()).toBe("<p>b</p><p>a</p>");
});
test("a list button leaves a code block between paragraphs alone", () => {
  const { editor } = make({ content: "<ul><li><p>a</p></li></ul><pre><code>x</code></pre><p>b</p>" });
  selectAll(editor);
  editor.run("toggleBulletList");
  expect(editor.getHTML()).toBe("<ul><li><p>a</p></li></ul><pre><code>x</code></pre><ul><li><p>b</p></li></ul>");
});

test("bold on a mixed selection makes all of it bold", () => {
  const { editor } = make({ content: "<p><strong>one</strong> two</p>" });
  selectAll(editor);
  expect(editor.isActive("bold")).toBe(false);
  editor.run("toggleBold");
  expect(editor.getHTML()).toBe("<p><strong>one two</strong></p>");
  expect(editor.isActive("bold")).toBe(true);
});
test("a trailing space does not make bold look off", () => {
  const { editor } = make({ content: "<p>word next</p>" });
  select(editor, "word ");
  editor.run("toggleBold");
  expect(editor.isActive("bold")).toBe(true);
  editor.run("toggleBold");
  expect(editor.getHTML()).toBe("<p>word next</p>");
});

test.each([
  ['<u style="font-weight: 400">x</u>', "<u>x</u>"],
  ['<em style="font-weight: 400">x</em>', "<em>x</em>"],
  ['<sup style="font-style: normal">x</sup>', "<sup>x</sup>"],
  ['<strong style="font-style: normal">x</strong>', "<strong>x</strong>"],
  ['<i style="font-style: normal">x</i>', "x"],
])("%s is read correctly", (input, output) => expect(roundTrip(`<p>${input}</p>`)).toBe(`<p>${output}</p>`));

test("pasting a URL with the cursor in a link does not change its address", () => {
  const { editor } = make({ content: '<p><a href="https://a.b">abc</a></p>' });
  select(editor, "a", true);
  editor.view.pasteText("https://new.example", new Event("paste") as ClipboardEvent);
  expect(editor.getHTML()).toContain('href="https://a.b"');
  expect(editor.getText()).toBe("ahttps://new.examplebc");
});

test("checking commands on a long selection builds no changes", () => {
  const { editor } = make({ content: "<p>a</p>".repeat(300) });
  selectAll(editor);
  // Building a step per block on every toolbar refresh froze long documents.
  let steps = 0;
  const { state } = editor.view;
  const original = Object.getOwnPropertyDescriptor(EditorState.prototype, "tr")!;
  Object.defineProperty(EditorState.prototype, "tr", {
    configurable: true,
    get() {
      const tr = original.get!.call(this);
      const step = tr.step.bind(tr);
      tr.step = (s: never) => (steps++, step(s));
      return tr;
    },
  });
  try {
    for (const [name, args] of [["setAlign", "center"], ["setLineHeight", "2"], ["indent"], ["outdent"], ["setTextColor", "red"],
      ["clearFormatting"], ["setHeading", 1], ["toggleBulletList"], ["toggleBlockquote"], ["setLink", { href: "/" }]] as const)
      editor.can(name, args);
  } finally {
    Object.defineProperty(EditorState.prototype, "tr", original);
  }
  expect(steps).toBe(0);
  expect(editor.view.state).toBe(state);
});

test("setHTML keeps the cursor near its place while the editor has focus", () => {
  const { editor } = make({ content: "<p>one two three</p>" });
  editor.focus();
  select(editor, "two", true);
  editor.setHTML("<p>one two 3</p>");
  type(editor, "!");
  expect(editor.getHTML()).toBe("<p>one two! 3</p>");
});
