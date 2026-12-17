import { safeColor, safeFontFamily, safeFontSize, safeImageUrl, safeLinkUrl } from "../../src/core/safe";

test.each([
  "javascript:alert(1)", "JaVaScRiPt:alert(1)", "java\nscript:alert(1)", " \u0001javascript:x",
  "java\u200bscript:x", "data:text/html,x", "vbscript:x", "file:///c:/a", "",
])("link rejects %j", (u) => expect(safeLinkUrl(u)).toBeNull());
test.each(["https://a.b/c?d=1#e", "http://a.b", "mailto:a@b.c", "tel:+880123", "/a", "a/b", "#x", "?q=1", "//a.b/c"])(
  "link keeps %j", (u) => expect(safeLinkUrl(u)).toBe(u));
test.each(["data:image/png;base64,AA", "blob:https://a/b", "mailto:a@b.c", "javascript:x"])(
  "image rejects %j", (u) => expect(safeImageUrl(u)).toBeNull());
test.each(["https://a.b/c.png", "/c.png"])("image keeps %j", (u) => expect(safeImageUrl(u)).toBe(u));
test.each(["red;position:fixed", "url(x)", "expression(1)", "var(--x)", "inherit", "transparent", ""])(
  "colour rejects %j", (c) => expect(safeColor(c)).toBeNull());
test.each(["red", "#fff", "rgb(1, 2, 3)", "rgba(1, 2, 3, 0.5)", "hsl(1 2% 3%)"])(
  "colour keeps %j", (c) => expect(safeColor(c)).toBe(c));
test.each(["12px", "1.5em", "90%", "2rem", "11pt"])("size keeps %j", (s) => expect(safeFontSize(s)).toBe(s));
test.each(["12", "calc(1px)", "1vw", "-1px", "12px;x:y"])("size rejects %j", (s) => expect(safeFontSize(s)).toBeNull());
test.each(["'SolaimanLipi', sans-serif", "সোলায়মান লিপি"])("font keeps %j", (f) => expect(safeFontFamily(f)).toBe(f));
test.each(["a;b", "url(x)", "a}b", "inherit", ""])("font rejects %j", (f) => expect(safeFontFamily(f)).toBeNull());
