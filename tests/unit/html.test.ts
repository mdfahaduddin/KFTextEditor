import { combineExtensions } from "../../src/core/extension";
import { parseHTML, serializeHTML } from "../../src/core/html";
import { base } from "../../src/extensions/base";

const { schema } = combineExtensions([base()]);
const roundTrip = (h: string) => serializeHTML(parseHTML(h, schema));

test("keeps paragraphs and line breaks", () =>
  expect(roundTrip("<p>a<br>b</p><p>বাংলা</p>")).toBe("<p>a<br>b</p><p>বাংলা</p>"));
test("empty document is an empty string", () => {
  expect(roundTrip("")).toBe("");
  expect(roundTrip("<p></p>")).toBe("");
});
test("two empty paragraphs are not empty", () =>
  expect(roundTrip("<p></p><p></p>")).toBe("<p></p><p></p>"));
test("drops unsupported tags, keeps their text", () =>
  expect(roundTrip("<section><blink>hi</blink></section>")).toBe("<p>hi</p>"));
test("drops script and style with their text", () =>
  expect(roundTrip("<script>x()</script><style>p{}</style><p>ok</p>")).toBe("<p>ok</p>"));
test("loading HTML does not run it", async () => {
  parseHTML('<img src="x" onerror="globalThis.pwned = true"><p>a</p>', schema);
  await new Promise((r) => setTimeout(r, 50));
  expect((globalThis as { pwned?: boolean }).pwned).toBeUndefined();
});
