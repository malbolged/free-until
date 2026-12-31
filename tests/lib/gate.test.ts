import { describe, expect, test } from "vitest";
import { type Action, type Control, gate, staysOnSite } from "../../convex/lib/gate";

const home = "https://www.tool.example/qr";
const context = {
  home,
  approvedHosts: ["files.example"],
  used: { steps: 0, seconds: 0, dollars: 0 },
};
const control = (change: Partial<Control>): Control => ({
  label: "",
  type: "",
  hints: "",
  href: null,
  ...change,
});
const click = (label: string, href: string | null = null): Action => ({
  kind: "click",
  control: control({ label, href }),
});
const typeInto = (change: Partial<Control>): Action => ({
  kind: "type",
  control: control(change),
  text: "x",
});
const demandOf = (action: Action) => {
  const ruling = gate(action, context);
  return !ruling.ok && ruling.why === "demand" ? ruling.demand : null;
};

describe("fields we never fill in", () => {
  test.each<[Partial<Control>, string]>([
    [{ type: "email" }, "email"],
    [{ type: "text", label: "Your e-mail address" }, "email"],
    [{ type: "text", hints: "user_email" }, "email"],
    [{ type: "password" }, "account"],
    [{ type: "tel" }, "phone"],
    [{ type: "text", hints: "cc-number" }, "card"],
    [{ type: "text", label: "Card number" }, "card"],
  ])("%o is refused as %s", (field, demand) => {
    expect(demandOf(typeInto(field))).toBe(demand);
  });

  test.each<Partial<Control>>([
    { type: "url", label: "Website link" },
    { type: "text", label: "Invoice number" },
    { type: "text", label: "Business name" },
    { type: "", label: "Notes" },
  ])("%o is allowed", (field) => {
    expect(gate(typeInto(field), context)).toEqual({ ok: true });
  });
});

describe("buttons we never press", () => {
  test.each([
    ["Sign up", "account"],
    ["Log in to download", "account"],
    ["Create a free account", "account"],
    ["Continue with Google", "account"],
    ["Start your 7-day free trial", "payment"],
    ["Upgrade", "payment"],
    ["Subscribe now", "payment"],
    ["Pay and download", "payment"],
  ])("%s is refused as %s", (label, demand) => {
    expect(demandOf(click(label))).toBe(demand);
  });

  test.each([
    "Download",
    "Download PNG",
    "Create QR code",
    "Compress",
    "Design",
    "Payment terms text",
  ])("%s is allowed", (label) => {
    expect(gate(click(label), context)).toEqual({ ok: true });
  });
});

test("submit buttons and mistyped fields are judged for what they are", () => {
  const submit = control({ type: "submit", label: "Sign up", hints: "btn" });
  expect(demandOf({ kind: "click", control: submit })).toBe("account");
  expect(demandOf(typeInto({ type: "", label: "Email" }))).toBe("email");
  expect(
    demandOf({
      kind: "click",
      control: control({ type: "button", label: "Next", hints: "email-form" }),
    }),
  ).toBeNull();
});

describe("staying on the tool's site", () => {
  test.each([
    ["/download", true],
    ["https://cdn.tool.example/a.png", true],
    ["https://dl.files.example/a.png", true],
    ["blob:https://www.tool.example/1234", true],
    ["https://ads.example/", false],
    ["https://tool.example.evil.example/", false],
    ["https://nottool.example/", false],
    ["http://www.tool.example/", false],
    ["javascript:alert(1)", false],
    ["javascript:void(0)", true],
    ["data:image/png;base64,iVBORw0KGgo=", true],
    ["data:text/html,<script>alert(1)</script>", false],
    ["javascript:void(0);alert(1)", false],
    ["file:///etc/passwd", false],
  ])("%s stays: %s", (target, stays) => {
    expect(staysOnSite(target, home, ["files.example"])).toBe(stays);
  });

  test("an off-site link is refused", () => {
    expect(gate(click("Download", "https://ads.example/x"), context)).toMatchObject({
      why: "off-site",
    });
  });
});

test.each([{ steps: 15 }, { seconds: 180 }, { dollars: 0.1 }])("stops at the limit %o", (over) => {
  const used = { ...context.used, ...over };
  expect(gate(click("Download"), { ...context, used })).toEqual({ ok: false, why: "limit" });
});
