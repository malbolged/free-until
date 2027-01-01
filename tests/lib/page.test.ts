import { type Browser, chromium } from "playwright-core";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { bringIntoView, closePopup } from "../../convex/anchor";
import { leftOver, listControls, looks, withoutHiddenFields } from "../../convex/lib/page";

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: "chrome" });
}, 30_000);
afterAll(() => browser.close(), 30_000);

async function list(html: string) {
  const page = await browser.newPage();
  await page.setContent(html);
  const controls = await page.evaluate(listControls);
  await page.close();
  return controls;
}
const labels = async (html: string) => (await list(html)).map((control) => control.label);

describe("listControls, in a real browser", () => {
  test("finds ordinary buttons, links and fields", async () => {
    const html = `<button>Make</button><a href="/x">Help</a><label>Link <input name="u"></label>`;
    expect(await labels(html)).toEqual(["Make", "Help", "Link", "Link"]);
  });

  test("finds a button made from a plain box", async () => {
    expect(await labels(`<div style="cursor:pointer">COMPRESS</div>`)).toEqual(["COMPRESS"]);
  });

  test("lists such a box once, not again for everything inside it", async () => {
    const html = `<div style="cursor:pointer"><span>Get</span> <b>file</b></div>`;
    expect(await labels(html)).toEqual(["Get file"]);
  });

  test("prefers the real link inside a pressable box, so its address is checked", async () => {
    const html = `<div style="cursor:pointer"><a href="https://elsewhere.example/">Get</a></div>`;
    const controls = await list(html);
    expect(controls).toHaveLength(1);
    expect(controls[0]).toMatchObject({ tag: "a", href: "https://elsewhere.example/" });
  });

  test("ignores plain text and hidden controls", async () => {
    expect(await labels(`<p>Free!</p><button style="display:none">Pay</button>`)).toEqual([]);
  });

  test("keeps hidden file fields, and never reads a password", async () => {
    const html = `<input type="file" hidden id="f"><input type="password" value="secret">`;
    const controls = await list(html);
    expect(controls.map((control) => control.type)).toEqual(["file", "password"]);
    expect(JSON.stringify(controls)).not.toContain("secret");
  });

  test("a button whose menu is already open is not pressed again", async () => {
    const button = (open: boolean) =>
      `<button aria-haspopup="menu" aria-expanded="${open}">Download</button>`;
    expect((await list(button(true)))[0]?.covered).toBe(true);
    expect((await list(button(false)))[0]?.covered).toBe(false);
  });

  test("says when an open menu switches off the rest of the page", async () => {
    const menu = `<div role="menuitem" style="pointer-events:auto;height:20px">PNG</div>`;
    const controls = await list(
      `<div style="pointer-events:none"><button>Download</button>${menu}</div>`,
    );
    expect(controls.map(({ label, covered }) => [label, covered])).toEqual([
      ["Download", true],
      ["PNG", false],
    ]);
  });

  test("says when an open menu covers a button", async () => {
    const menu = `<div style="position:fixed;inset:0;background:#fff"><button>PNG</button></div>`;
    const controls = await list(`<button>Download</button><p>x</p>${menu}`);
    expect(controls.map(({ label, covered }) => [label, covered])).toEqual([
      ["Download", true],
      ["PNG", false],
    ]);
  });
});

describe("bringIntoView", () => {
  const see = async (html: string) => {
    const page = await browser.newPage();
    await page.setContent(html);
    const seen = await bringIntoView(page, "Create an account to download");
    await page.close();
    return seen;
  };
  const words = `<p>Create an account to download</p>`;

  test("finds words far down the page", async () => {
    expect(await see(`<div style="height:3000px"></div>${words}`)).toBe(true);
  });
  test("refuses words hidden behind a pop-up", async () => {
    const popup = `<div style="position:fixed;inset:0;background:#fff">Welcome gift</div>`;
    expect(await see(words + popup)).toBe(false);
  });
});

describe("closePopup", () => {
  const popup = (button: string) =>
    `<p>Create an account to download</p>
     <div id="ad" style="position:fixed;inset:0;background:#fff">Gift ${button}</div>`;
  const close = `<div style="cursor:pointer" onclick="ad.remove()">close</div>`;
  const attempt = async (html: string) => {
    const page = await browser.newPage();
    await page.setContent(html);
    const printed: string[] = [];
    const closed = await closePopup(page, "https://tool.example/", [], (text) => {
      printed.push(text);
      return Promise.resolve();
    });
    const seen = await bringIntoView(page, "Create an account to download");
    await page.close();
    return { closed, seen, printed };
  };

  test("closes an advert, says so, and then the words can be read", async () => {
    expect(await attempt(popup(close))).toEqual({
      closed: true,
      seen: true,
      printed: ["Closed a pop-up"],
    });
  });
  test("leaves everything alone when there is nothing to close", async () => {
    expect(await attempt(popup("<button>Copy code</button>"))).toEqual({
      closed: false,
      seen: false,
      printed: [],
    });
  });
});

describe("a file the page did not notice", () => {
  const page = `<input type="file" hidden><button>CHOOSE FILES</button><button>Help</button>`;

  test("leaves the visible button as the only way to give it", async () => {
    const left = withoutHiddenFields(await list(page));
    expect(left.map(({ label }) => label)).toEqual(["CHOOSE FILES", "Help"]);
  });

  test("keeps the field when there is no such button", async () => {
    const controls = await list(`<input type="file" hidden><button>Help</button>`);
    expect(withoutHiddenFields(controls)).toEqual(controls);
  });

  test("a new button or new words count as noticing", async () => {
    const before = { text: "Hello", controls: await list(page) };
    expect(looks({ ...before })).toBe(looks(before));
    expect(looks({ ...before, text: "sample.docx" })).not.toBe(looks(before));
    expect(looks({ ...before, controls: await list(`${page}<button>Convert</button>`) })).not.toBe(
      looks(before),
    );
  });
});

test("knows which values still have to be typed", () => {
  const values = { name: "Robin", skill: "Baking", title: "Baker" };
  const history = ["type “Name” = name", "type “Skill” = skill (failed: gone)", "click “title”"];
  expect(leftOver(values, history)).toEqual(["skill", "title"]);
});
