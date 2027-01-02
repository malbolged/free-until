import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const race = (page: Page) => page.locator("#race");
const tryIt = (page: Page) => page.locator("#try");

test.beforeEach(({ page }) => {
  // A page that logs an error has a bug, even when the test would still pass.
  page.on("console", (message) => {
    if (message.type() === "error") throw new Error(message.text());
  });
});

test("a visitor bets, watches the race and sees who was free", async ({ page }) => {
  await page.goto("/");
  await race(page).getByRole("button", { name: "Bet on Wall Cut" }).click();
  await expect(race(page).getByText("Real runs from 31 December 2026")).toBeVisible();
  // The list of jobs above it is long, and must not push the lanes off the screen.
  await expect(race(page).locator(".lane").first()).toBeInViewport({ ratio: 1 });
  await expect(race(page)).toContainText("Not this one. Wall Cut asked for an account");
  await expect(race(page)).toContainText("Clean Cut and Other Cut.");
  await expect(race(page).locator(".lane").nth(1)).toContainText("Your bet. 1 bet");

  // The first bet counts. Coming back must not offer another one.
  await page.reload();
  await expect(race(page)).toContainText("Not this one. Wall Cut");
  await expect(race(page).getByRole("button", { name: /^Bet on/ })).toHaveCount(0);
});

test("a promise stands next to what happened", async ({ page }) => {
  await page.goto("/");
  const promises = page.locator("#promises");
  await expect(promises).toContainText("5 of 6 promises held up");
  await expect(promises.getByRole("article")).toHaveCount(1);
  await expect(promises.getByRole("article")).toContainText("100% free");
  await expect(promises.getByRole("article")).toContainText("Create an account to download");
  await expect(promises.getByRole("article")).toContainText("From the people who make Wall Cut");
  await promises.getByText("See the moment").click();
  await expect(promises.getByRole("img", { name: "Pressed “Download”" })).toBeVisible();
  await promises.getByRole("link", { name: "Wall Cut" }).click();
  await expect(page).toHaveURL(/tool\/wall-cut/);
});

test("a receipt lists who else the page called", async ({ page }) => {
  await page.goto("/tool/wall-cut");
  await page.getByText("2 tracking companies called").click();
  await expect(page.locator(".trackers")).toContainText("contacted Google and Meta");
  await expect(page.locator("main")).toContainText("1 press");
  await page.goto("/tool/clean-cut");
  await expect(page.locator("main")).toContainText("No tracking company we know was called");
});

test("a copied link shows the right picture when it is posted", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/job/cutout");
  await page.getByRole("button", { name: "Copy the link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/share\/job\/cutout\.html$/,
  );
});

test("a receipt says when it repeats the last one", async ({ page }) => {
  await page.goto("/tool/clean-cut");
  await expect(page.locator("main")).toContainText("Same steps as our last check");
});

test("the steps of a receipt arrive when someone unfolds it", async ({ page }) => {
  await page.goto("/job/cutout");
  const ticket = page.locator(".results .ticket").first();
  await expect(ticket.getByText("Gave it our sample file")).toHaveCount(0);
  await ticket.getByText("All 3 steps, with photos").click();
  await expect(ticket.getByText("Gave it our sample file")).toBeVisible();
});

test("two tools for one job can be put side by side", async ({ page }) => {
  await page.goto("/job/cutout");
  await page.getByLabel("Compare").selectOption("clean-cut");
  await page.getByLabel("with", { exact: true }).selectOption("wall-cut");
  await page.getByRole("button", { name: "Put them side by side" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clean Cut or Wall Cut?");
  await expect(page.getByText(/^Clean Cut\. It gave us the file/)).toBeVisible();
  await expect(page.locator(".receipt")).toHaveCount(2);
});

test("a race works inside someone else's article", async ({ page }) => {
  await page.goto("/job/cutout");
  const code = await page.locator(".snippet").innerText();
  await page.setContent(`<h1>An article</h1>${code}`);
  const frame = page.frameLocator("iframe");
  await frame.getByRole("button", { name: "Watch without betting" }).click();
  await frame.getByRole("button", { name: "Skip to the stamps" }).click();
  await expect(frame.locator(".ticket")).toHaveCount(3);
});

test("the race of the day gives a result to send, without the answer in it", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await race(page).getByRole("button", { name: "Bet on Clean Cut" }).click();
  await race(page).getByRole("button", { name: "Skip to the stamps" }).click();
  await race(page).getByRole("button", { name: "Copy my result" }).click();
  await expect(race(page).getByRole("button", { name: "Copied" })).toBeVisible();
  const sent = await page.evaluate(() => navigator.clipboard.readText());
  expect(sent).toContain("🟩");
  expect(sent).not.toContain("Clean Cut");
});

test("ten photos can be guessed, and every miss is explained", async ({ page }) => {
  await page.goto("/guess");
  const photos = 6;
  for (let n = 1; n <= photos; n += 1) {
    await expect(page.getByRole("heading", { name: `${n} of ${photos}:` })).toBeVisible();
    await expect(page.locator(".shot .stamp")).toHaveCount(0);
    await page.getByRole("button", { name: "Free", exact: true }).click();
    await expect(page.locator(".shot .stamp")).toBeVisible();
    await page.getByRole("button", { name: n === photos ? "See my score" : "Next photo" }).click();
  }
  await expect(page.getByRole("heading", { name: `5 of ${photos}` })).toBeVisible();
  await expect(page.getByText("Wrong: Wall Cut.")).toBeVisible();
  await page.getByRole("button", { name: "Ten new photos" }).click();
  await expect(page.getByRole("heading", { name: `1 of ${photos}:` })).toBeVisible();
});

for (const [ending, says] of [
  ["waiting", "Time is up. Checking."],
  ["stopped", "It stopped"],
  ["outlived", "Still working after"],
] as const) {
  test(`the seven-day clock can end as "${ending}"`, async ({ page }) => {
    await page.goto(`/?clock=${ending}`);
    const clock = page.locator("#clock");
    await expect(clock).toContainText(says);
    await expect(clock.getByRole("timer")).toHaveCount(0);
    // The link is only shown once a scan can't spoil the test any more.
    await expect(clock.getByRole("link", { name: "https://code.example/abc" })).toHaveCount(
      ending === "waiting" ? 0 : 1,
    );
  });
}

test("text can be twice as big without falling off the side", async ({ page }) => {
  for (const path of ["/", "/how", "/numbers", "/guess", "/accuracy", "/job/cutout"]) {
    await page.goto(path);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over, path).toBeLessThanOrEqual(0);
  }
});

test("an old or broken link still leads somewhere", async ({ page }) => {
  for (const path of ["/tool/gone", "/job/gone", "/vs/gone/away", "/nothing-here", "/tool/"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
    expect(await page.locator("main a, main button").count(), path).toBeGreaterThan(0);
  }
});

test("the keyboard can jump straight to the content, and offline is said out loud", async ({
  page,
  context,
}) => {
  await page.goto("/helper");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await expect(page.getByText("You are offline.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("You are offline.")).toHaveCount(0);
});

test("people can ask us to try a tool", async ({ page }) => {
  await page.goto("/suggest?site=nonsense");
  await page.getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("alert")).toHaveText("That does not look like a web address.");
  await page.getByLabel("Its address").fill("new-tool.example");
  await page.getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("status")).toContainText("the rules of new-tool.example first");
});

test("people can get the browser helper and follow a tool", async ({ page }) => {
  await page.goto("/helper");
  await expect(page.getByRole("link", { name: "Download the helper" })).toHaveAttribute(
    "href",
    "/free-until-helper.zip",
  );
  await page.goto("/tool/clean-cut");
  await expect(page.getByRole("link", { name: "Tell me when it changes" })).toHaveAttribute(
    "href",
    "https://t.me/FreeUntilBot?start=follow-clean-cut",
  );
});

test("results can be put in another order", async ({ page }) => {
  await page.goto("/");
  const results = page.locator("#results");
  await results.getByRole("button", { name: "Remove a photo background" }).click();
  await results.getByLabel("Show").selectOption("Fewest trackers");
  await expect(results.locator(".ticket h3")).toHaveText(["Clean Cut", "Other Cut", "Wall Cut"]);
});

test("a tool's page says which buttons lead to the file", async ({ page }) => {
  await page.goto("/tool/clean-cut");
  await expect(page.locator(".way")).toContainText("To get your file, press Download");
  await expect(page.locator(".past")).toContainText(/30.–.31 December/);
  await expect(page.locator(".past")).toContainText("Checked 3 times");
  await page.goto("/tool/wall-cut");
  await expect(page.locator(".receipt").first()).toBeVisible();
  await expect(page.locator(".way")).toHaveCount(0);
});

test("the page shows what changed and the tricks we met", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "What changed" })).toContainText("Was Free, now");
  const tricks = page.getByRole("region", { name: "Tricks we met" });
  await expect(tricks.getByRole("link", { name: "Wall Cut" })).toBeVisible();
});

test("a job page answers questions from its receipts", async ({ page }) => {
  await page.goto("/job/cutout");
  await page.getByText("Do I have to sign up or pay?").click();
  await expect(page.getByText("Wall Cut stopped us before the download.")).toBeVisible();
});

test("a job has its own page, with its own race", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "A page just for this job" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Turn a Word file into a PDF, for free?",
  );
  await expect(page.locator("main")).toContainText(
    "Yes. All 2 tools we tried are free all the way",
  );
  await expect(race(page)).toHaveCount(0);

  await page.goto("/job/cutout");
  await expect(page.locator("main")).toContainText("Sometimes. 2 of the 3 tools we tried are free");
  await expect(race(page).getByRole("button", { name: "Bet on Wall Cut" })).toBeVisible();
  await expect(tryIt(page).getByLabel("Job")).toHaveValue("cutout");
});

test("betting works with only a keyboard", async ({ page }) => {
  await page.goto("/");
  await race(page).getByRole("button", { name: "Bet on Clean Cut" }).focus();
  await page.keyboard.press("Enter");
  // The pressed button disappears, so the focus has to land somewhere in the race.
  await expect(race(page).locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(race(page).locator("button:focus")).toHaveCount(1);
  await expect(race(page)).toContainText("You were right. Clean Cut is free all the way.");
});

test("a job where everything is free says why it has no race", async ({ page }) => {
  await page.goto("/");
  await race(page).getByRole("button", { name: "Turn a Word file into a PDF" }).click();
  await expect(race(page)).toContainText("All 2 tools gave us a clean file for nothing");
  await race(page).getByRole("button", { name: "Remove a photo background" }).click();
  await expect(race(page).getByRole("button", { name: "Watch without betting" })).toBeVisible();
});

test("a visitor sends the robot and watches it finish", async ({ page }) => {
  await page.goto("/");
  await tryIt(page).getByLabel("Job").selectOption({ label: "Remove a photo background" });
  await tryIt(page).getByLabel("Tool").selectOption({ label: "Wall Cut" });
  await expect(tryIt(page).getByLabel("Your link")).toHaveCount(0);
  await tryIt(page).getByRole("button", { name: "Send the robot" }).click();
  await expect(tryIt(page).getByRole("button", { name: "Working…" })).toBeDisabled();
  await expect(tryIt(page).getByRole("status")).toHaveText("Wall Cut: Wall at step 3");
  await expect(tryIt(page).locator(".receipt")).toContainText("Create an account to download");
  await expect(tryIt(page).getByRole("button", { name: "Send the robot" })).toBeEnabled();
});

test("a QR code needs a link, and a bad one gets a clear answer", async ({ page }) => {
  await page.goto("/");
  await tryIt(page).getByLabel("Job").selectOption({ label: "Make a QR code" });
  await tryIt(page).getByLabel("Your link").fill("nonsense");
  await tryIt(page).getByRole("button", { name: "Send the robot" }).click();
  await expect(tryIt(page).getByRole("status")).toHaveText(
    "That does not look like a web address.",
  );
  await tryIt(page).getByLabel("Your link").fill("example.com");
  await tryIt(page).getByRole("button", { name: "Send the robot" }).click();
  await expect(tryIt(page).getByRole("status")).toHaveText("Plain QR: Free");
});

test("saying what you need shows the right job", async ({ page }) => {
  await page.goto("/");
  const results = page.locator("#results");
  await results.getByLabel("Name a tool").fill("cut out the background of my cat");
  await results.getByRole("button", { name: "Is it free?" }).click();
  await expect(results.locator(".answer")).toContainText("Really free: Clean Cut and Other Cut");
  await expect(results).toContainText("1 more result is still being checked.");
});

test("a tool that does two jobs says which receipt is which", async ({ page }) => {
  await page.goto("/");
  const results = page.locator("#results");
  await results.getByLabel("Name a tool").fill("Clean Cut");
  await results.getByRole("button", { name: "Is it free?" }).click();
  await expect(results.locator(".ticket")).toHaveCount(2);
  await expect(results.locator(".ticket").first()).toContainText("Turn a Word file into a PDF");
  await expect(results.locator(".ticket").last()).toContainText("Remove a photo background");
});

test("a visitor opens a receipt and says it is wrong", async ({ page }) => {
  await page.goto("/");
  await page.locator("#results").getByRole("button", { name: "Remove a photo background" }).click();
  await page.locator("#results").getByRole("link", { name: "Wall Cut" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Is Wall Cut really free?");
  const text = page.getByLabel("Tell us what we got wrong");
  await text.fill("There are too many of these today");
  await page.getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("alert")).toHaveText("We are getting a lot of these.");
  await text.fill("There is a free button lower down");
  await page.getByRole("button", { name: "Send it" }).click();
  await expect(page.getByRole("status")).toContainText("We will run Wall Cut again");
});

for (const path of [
  "/",
  "/tool/wall-cut",
  "/tool/unknown",
  "/job/cutout",
  "/job/unknown",
  "/accuracy",
  "/helper",
  "/suggest",
  "/access",
  "/guess",
  "/how",
  "/numbers",
  "/embed/cutout",
  "/vs/clean-cut/wall-cut",
  "/vs/clean-cut/plain-qr",
  "/invite",
]) {
  test(`${path} fits the screen and can be read by everyone`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Fetching|Finding|Counting/)).toHaveCount(0);
    const spill = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(spill).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([]);
  });
}
