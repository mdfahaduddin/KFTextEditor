import { combineExtensions } from "../../src/core/extension";
import { base } from "../../src/extensions/base";

test("duplicate extension names throw", () =>
  expect(() => combineExtensions([base(), base()])).toThrow('Duplicate extension "base"'));
test("duplicate command names throw", () => {
  const a = { name: "a", commands: () => ({ x: () => () => true }) };
  expect(() => combineExtensions([base(), a, { ...a, name: "b" }])).toThrow('Duplicate command "x"');
});
