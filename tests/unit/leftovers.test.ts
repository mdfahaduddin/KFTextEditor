import { make, select, type } from "./helpers";

const roundTrip = (content: string) => make({ content }).editor.getHTML();
const press = (editor: ReturnType<typeof make>["editor"], key: string, rest: KeyboardEventInit = {}) =>
  editor.view.someProp("handleKeyDown", (f) => f(editor.view, new KeyboardEvent("keydown", { key, ...rest })));

describe("a line break at the end of a paragraph, which browsers do not show", () => {
  test("is dropped on load, so blank lines from other editors have the right height", () => {
    expect(roundTrip("<p>a</p><p><br></p><p>b<br></p><h2><strong>c<br></strong></h2>")).toBe("<p>a</p><p></p><p>b</p><h2><strong>c</strong></h2>");
    expect(roundTrip("<p><br></p>")).toBe("");
    expect(roundTrip("<p><br class='ProseMirror-trailingBreak'></p>")).toBe("");
  });
  test("is saved twice when someone added it here, so it shows, and survives a reload", () => {
    const { editor } = make({ content: "<p>a</p>" });
    select(editor, "a", true);
    press(editor, "Enter", { shiftKey: true });
    expect(editor.getHTML()).toBe("<p>a<br><br></p>");
    expect(roundTrip("<p>a<br><br></p>")).toBe("<p>a<br><br></p>");
    type(editor, "b");
    expect(editor.getHTML()).toBe("<p>a<br>b</p>");
  });
});

test("a list can start at 0", () => {
  expect(roundTrip('<ol start="0"><li><p>a</p></li></ol>')).toBe('<ol start="0"><li><p>a</p></li></ol>');
});

test("Enter in an aligned list item keeps the alignment", () => {
  const { editor } = make({ content: '<ul><li><p style="text-align: center;">a</p></li></ul>' });
  select(editor, "a", true);
  press(editor, "Enter");
  type(editor, "b");
  expect(editor.getHTML()).toBe('<ul><li><p style="text-align: center;">a</p></li><li><p style="text-align: center;">b</p></li></ul>');
});

test("text of form fields and drawings is not content", () => {
  expect(roundTrip("<p>a<textarea>t</textarea><select><option>o</option></select><svg><title>s</title></svg></p>")).toBe("<p>a</p>");
});
