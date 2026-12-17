import { ValueSync } from "../../src/react/value-sync";

test("late echo of an older value is ignored", () => {
  const s = new ValueSync();
  s.sent("a");
  s.sent("ab");
  s.sent("abc");
  expect(s.shouldReplace("a")).toBe(false);
  expect(s.shouldReplace("abc")).toBe(false);
});
test("going back to an old value after the latest echo is a real change", () => {
  const s = new ValueSync();
  s.sent("a");
  s.sent("ab");
  s.shouldReplace("ab");
  expect(s.shouldReplace("a")).toBe(true);
});
test("unknown value replaces", () => expect(new ValueSync().shouldReplace("x")).toBe(true));
