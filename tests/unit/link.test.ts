import { getLink } from "../../src/extensions/link";
import { make, select, type } from "./helpers";

const link = (text: string, href = "https://a.b") => `<a href="${href}">${text}</a>`;

test("new tab link has target and rel", () => {
  const html = '<p><a href="https://a.b" target="_blank" rel="noopener noreferrer">x</a></p>';
  expect(make({ content: html }).editor.getHTML()).toBe(html);
});
test("unsafe link loses the link, keeps the text", () =>
  expect(make({ content: '<p><a href="javascript:x">t</a></p>' }).editor.getHTML()).toBe("<p>t</p>"));
test("formatting stays inside the link", () =>
  expect(make({ content: `<p>${link("a<strong>b</strong>")}</p>` }).editor.getHTML()).toBe(`<p>${link("a<strong>b</strong>")}</p>`));
test("setLink on a selection links it", () => {
  const { editor } = make({ content: "<p>one two</p>" });
  select(editor, "two");
  expect(editor.run("setLink", { href: "https://a.b" })).toBe(true);
  expect(editor.getHTML()).toBe(`<p>one ${link("two")}</p>`);
});
test("setLink with no selection inserts text, or the URL", () => {
  const a = make().editor;
  a.run("setLink", { href: "https://a.b", text: "t" });
  expect(a.getHTML()).toBe(`<p>${link("t")}</p>`);
  const b = make().editor;
  b.run("setLink", { href: "https://a.b" });
  expect(b.getHTML()).toBe(`<p>${link("https://a.b")}</p>`);
});
test("setLink with the cursor inside a link updates the whole link", () => {
  const { editor } = make({ content: `<p>x ${link("a<strong>b</strong>c")} y</p>` });
  select(editor, "a", true);
  expect(getLink(editor.view.state)).toMatchObject({ href: "https://a.b", newTab: false, text: "abc" });
  editor.run("setLink", { href: "/new", text: "abc" });
  expect(editor.getHTML()).toBe(`<p>x ${link("a<strong>b</strong>c", "/new")} y</p>`);
  editor.run("setLink", { href: "/new", text: "z" });
  expect(editor.getHTML()).toBe(`<p>x ${link("z", "/new")} y</p>`);
});
test("setLink rejects unsafe or missing URLs", () => {
  const { editor, calls } = make({ content: "<p>a</p>" });
  select(editor, "a");
  for (const args of [{ href: "javascript:x" }, {}, null, "https://a.b"]) expect(editor.run("setLink", args)).toBe(false);
  expect(calls).toEqual([]);
});
test("removeLink with the cursor inside removes the whole link", () => {
  const { editor } = make({ content: `<p>${link("abc")}</p>` });
  select(editor, "a", true);
  expect(editor.run("removeLink")).toBe(true);
  expect(editor.getHTML()).toBe("<p>abc</p>");
  expect(editor.can("removeLink")).toBe(false);
});
test("typing after a link is not linked", () => {
  const { editor } = make({ content: `<p>${link("a")}</p>` });
  select(editor, "a", true);
  type(editor, "b");
  expect(editor.getHTML()).toBe(`<p>${link("a")}b</p>`);
});
test("clearFormatting keeps the link", () => {
  const { editor } = make({ content: `<p>${link("<strong>a</strong>")}</p>` });
  select(editor, "a");
  editor.run("clearFormatting");
  expect(editor.getHTML()).toBe(`<p>${link("a")}</p>`);
});
const paste = new Event("paste") as ClipboardEvent;
test("pasting a URL over selected text links it", () => {
  const { editor } = make({ content: "<p>one two</p>" });
  select(editor, "two");
  editor.view.pasteText("https://a.b/?q=1", paste);
  expect(editor.getHTML()).toBe(`<p>one ${link("two", "https://a.b/?q=1")}</p>`);
});
test("pasting a URL with no selection inserts a link", () => {
  const { editor } = make();
  editor.view.pasteText("https://a.b", paste);
  expect(editor.getHTML()).toBe(`<p>${link("https://a.b")}</p>`);
});
test("pasting a URL in a code block inserts plain text", () => {
  const { editor } = make({ content: "<pre><code>abc</code></pre>" });
  select(editor, "b");
  editor.view.pasteText("https://a.b", paste);
  expect(editor.getHTML()).toBe("<pre><code>ahttps://a.bc</code></pre>");
});
test("pasting a sentence with a URL is ordinary text", () => {
  const { editor } = make();
  editor.view.pasteText("see https://a.b now", paste);
  expect(editor.getHTML()).toBe("<p>see https://a.b now</p>");
});
