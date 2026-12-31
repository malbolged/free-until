import { expect, test } from "vitest";
import { trackersIn } from "../../convex/lib/trackers";

const HOME = "https://www.tool.example/convert";

test("names each company once, however many addresses it uses", () => {
  const hosts = ["www.google-analytics.com", "stats.g.doubleclick.net", "connect.facebook.net"];
  expect(trackersIn(hosts, HOME)).toEqual(["Google", "Meta"]);
});

test("never counts the tool itself", () => {
  expect(trackersIn(["www.hotjar.com", "static.hotjar.com"], "https://www.hotjar.com/")).toEqual(
    [],
  );
});

test.each(["fonts.gstatic.com", "cdn.jsdelivr.net", "js.stripe.com", "www.google.com"])(
  "does not call %s a tracker",
  (host) => expect(trackersIn([host], HOME)).toEqual([]),
);

test("is not fooled by a look-alike address", () => {
  expect(trackersIn(["nothotjar.com", "hotjar.com.example"], HOME)).toEqual([]);
});
