/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accuracy from "../accuracy.js";
import type * as anchor from "../anchor.js";
import type * as claims from "../claims.js";
import type * as clocks from "../clocks.js";
import type * as crons from "../crons.js";
import type * as daytona from "../daytona.js";
import type * as firecrawl from "../firecrawl.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_claim from "../lib/claim.js";
import type * as lib_first from "../lib/first.js";
import type * as lib_gate from "../lib/gate.js";
import type * as lib_hide from "../lib/hide.js";
import type * as lib_hop from "../lib/hop.js";
import type * as lib_judge from "../lib/judge.js";
import type * as lib_link from "../lib/link.js";
import type * as lib_page from "../lib/page.js";
import type * as lib_photo from "../lib/photo.js";
import type * as lib_receipt from "../lib/receipt.js";
import type * as lib_robots from "../lib/robots.js";
import type * as lib_route from "../lib/route.js";
import type * as lib_samples from "../lib/samples.js";
import type * as lib_stamps from "../lib/stamps.js";
import type * as lib_word from "../lib/word.js";
import type * as lib_words from "../lib/words.js";
import type * as live from "../live.js";
import type * as mastra from "../mastra.js";
import type * as races from "../races.js";
import type * as receipts from "../receipts.js";
import type * as reports from "../reports.js";
import type * as routes from "../routes.js";
import type * as runs from "../runs.js";
import type * as sentry from "../sentry.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accuracy: typeof accuracy;
  anchor: typeof anchor;
  claims: typeof claims;
  clocks: typeof clocks;
  crons: typeof crons;
  daytona: typeof daytona;
  firecrawl: typeof firecrawl;
  "lib/catalog": typeof lib_catalog;
  "lib/claim": typeof lib_claim;
  "lib/first": typeof lib_first;
  "lib/gate": typeof lib_gate;
  "lib/hide": typeof lib_hide;
  "lib/hop": typeof lib_hop;
  "lib/judge": typeof lib_judge;
  "lib/link": typeof lib_link;
  "lib/page": typeof lib_page;
  "lib/photo": typeof lib_photo;
  "lib/receipt": typeof lib_receipt;
  "lib/robots": typeof lib_robots;
  "lib/route": typeof lib_route;
  "lib/samples": typeof lib_samples;
  "lib/stamps": typeof lib_stamps;
  "lib/word": typeof lib_word;
  "lib/words": typeof lib_words;
  live: typeof live;
  mastra: typeof mastra;
  races: typeof races;
  receipts: typeof receipts;
  reports: typeof reports;
  routes: typeof routes;
  runs: typeof runs;
  sentry: typeof sentry;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
