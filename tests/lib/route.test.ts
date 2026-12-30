import { expect, test } from "vitest";
import type { Listed } from "../../convex/lib/page";
import { type KnownMove, recall } from "../../convex/lib/route";

const control = (index: number, label: string, more: Partial<Listed> = {}): Listed => ({
  index,
  label,
  tag: "button",
  type: "",
  hints: "",
  href: null,
  holds: "",
  onScreen: true,
  covered: false,
  top: 0,
  ...more,
});
const press: KnownMove = { move: "click", tag: "button", type: "", label: "Download", value: null };

test("finds the control wherever it moved to", () => {
  expect(recall(press, [control(0, "Menu"), control(7, "Download")])).toMatchObject({
    move: "click",
    control: 7,
  });
});

test("asks the AI instead when the page changed, or when two controls fit", () => {
  expect(recall(press, [control(0, "Get it")])).toBeNull();
  expect(recall(press, [control(0, "Download"), control(1, "Download")])).toBeNull();
  expect(recall(press, [control(0, "Download", { covered: true })])).toBeNull();
  expect(recall(press, [control(0, "Download", { tag: "a" })])).toBeNull();
  expect(recall(undefined, [control(0, "Download")])).toBeNull();
});
