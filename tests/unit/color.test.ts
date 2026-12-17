import { contrast, ensureContrast, isDark, parseColor, toCSS, type RGB } from "../../src/core/color";

test("contrast", () => expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21));
test.each([[[11, 15, 25]], [[33, 37, 41]], [[244, 236, 216]], [[255, 255, 255]], [[128, 128, 128]]])(
  "readable on %j",
  (bg) => {
    for (const c of [[0, 0, 0], [255, 255, 255], [37, 99, 235]] as RGB[])
      expect(contrast(ensureContrast(c, bg as RGB), bg as RGB)).toBeGreaterThanOrEqual(4.5);
  },
);
test("a readable colour is unchanged", () =>
  expect(ensureContrast([0, 0, 0], [255, 255, 255])).toEqual([0, 0, 0]));
test("parses hex and rgb", () => {
  expect(parseColor("#fff")).toEqual([255, 255, 255, 1]);
  expect(parseColor("#0b0f19")).toEqual([11, 15, 25, 1]);
  expect(parseColor("rgb(1, 2, 3)")).toEqual([1, 2, 3, 1]);
  expect(parseColor("rgba(1, 2, 3, 0.5)")).toEqual([1, 2, 3, 0.5]);
});
test("isDark and toCSS", () => {
  expect(isDark([11, 15, 25])).toBe(true);
  expect(isDark([244, 236, 216])).toBe(false);
  expect(toCSS([1, 2, 3])).toBe("rgb(1, 2, 3)");
});
