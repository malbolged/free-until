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
import type * as ask from "../ask.js";
import type * as assemblyai from "../assemblyai.js";
import type * as changes from "../changes.js";
import type * as claims from "../claims.js";
import type * as clocks from "../clocks.js";
import type * as crons from "../crons.js";
import type * as daytona from "../daytona.js";
import type * as firecrawl from "../firecrawl.js";
import type * as follows from "../follows.js";
import type * as http from "../http.js";
import type * as lib_allowance from "../lib/allowance.js";
import type * as lib_ask from "../lib/ask.js";
import type * as lib_badge from "../lib/badge.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_check from "../lib/check.js";
import type * as lib_claim from "../lib/claim.js";
import type * as lib_command from "../lib/command.js";
import type * as lib_first from "../lib/first.js";
import type * as lib_gate from "../lib/gate.js";
import type * as lib_hear from "../lib/hear.js";
import type * as lib_heavyVideo from "../lib/heavyVideo.js";
import type * as lib_helper from "../lib/helper.js";
import type * as lib_hide from "../lib/hide.js";
import type * as lib_history from "../lib/history.js";
import type * as lib_hop from "../lib/hop.js";
import type * as lib_iphone from "../lib/iphone.js";
import type * as lib_judge from "../lib/judge.js";
import type * as lib_link from "../lib/link.js";
import type * as lib_numbers from "../lib/numbers.js";
import type * as lib_openVideo from "../lib/openVideo.js";
import type * as lib_owner from "../lib/owner.js";
import type * as lib_page from "../lib/page.js";
import type * as lib_photo from "../lib/photo.js";
import type * as lib_price from "../lib/price.js";
import type * as lib_promise from "../lib/promise.js";
import type * as lib_questions from "../lib/questions.js";
import type * as lib_reader from "../lib/reader.js";
import type * as lib_receipt from "../lib/receipt.js";
import type * as lib_reply from "../lib/reply.js";
import type * as lib_robots from "../lib/robots.js";
import type * as lib_route from "../lib/route.js";
import type * as lib_samples from "../lib/samples.js";
import type * as lib_sharing from "../lib/sharing.js";
import type * as lib_stamps from "../lib/stamps.js";
import type * as lib_trackers from "../lib/trackers.js";
import type * as lib_tricks from "../lib/tricks.js";
import type * as lib_versus from "../lib/versus.js";
import type * as lib_video from "../lib/video.js";
import type * as lib_voice from "../lib/voice.js";
import type * as lib_word from "../lib/word.js";
import type * as lib_words from "../lib/words.js";
import type * as lib_work from "../lib/work.js";
import type * as lib_zip from "../lib/zip.js";
import type * as live from "../live.js";
import type * as mastra from "../mastra.js";
import type * as photon from "../photon.js";
import type * as races from "../races.js";
import type * as receipts from "../receipts.js";
import type * as reports from "../reports.js";
import type * as routes from "../routes.js";
import type * as runs from "../runs.js";
import type * as sentry from "../sentry.js";
import type * as visits from "../visits.js";
import type * as wishes from "../wishes.js";
import type * as workos from "../workos.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accuracy: typeof accuracy;
  anchor: typeof anchor;
  ask: typeof ask;
  assemblyai: typeof assemblyai;
  changes: typeof changes;
  claims: typeof claims;
  clocks: typeof clocks;
  crons: typeof crons;
  daytona: typeof daytona;
  firecrawl: typeof firecrawl;
  follows: typeof follows;
  http: typeof http;
  "lib/allowance": typeof lib_allowance;
  "lib/ask": typeof lib_ask;
  "lib/badge": typeof lib_badge;
  "lib/catalog": typeof lib_catalog;
  "lib/check": typeof lib_check;
  "lib/claim": typeof lib_claim;
  "lib/command": typeof lib_command;
  "lib/first": typeof lib_first;
  "lib/gate": typeof lib_gate;
  "lib/hear": typeof lib_hear;
  "lib/heavyVideo": typeof lib_heavyVideo;
  "lib/helper": typeof lib_helper;
  "lib/hide": typeof lib_hide;
  "lib/history": typeof lib_history;
  "lib/hop": typeof lib_hop;
  "lib/iphone": typeof lib_iphone;
  "lib/judge": typeof lib_judge;
  "lib/link": typeof lib_link;
  "lib/numbers": typeof lib_numbers;
  "lib/openVideo": typeof lib_openVideo;
  "lib/owner": typeof lib_owner;
  "lib/page": typeof lib_page;
  "lib/photo": typeof lib_photo;
  "lib/price": typeof lib_price;
  "lib/promise": typeof lib_promise;
  "lib/questions": typeof lib_questions;
  "lib/reader": typeof lib_reader;
  "lib/receipt": typeof lib_receipt;
  "lib/reply": typeof lib_reply;
  "lib/robots": typeof lib_robots;
  "lib/route": typeof lib_route;
  "lib/samples": typeof lib_samples;
  "lib/sharing": typeof lib_sharing;
  "lib/stamps": typeof lib_stamps;
  "lib/trackers": typeof lib_trackers;
  "lib/tricks": typeof lib_tricks;
  "lib/versus": typeof lib_versus;
  "lib/video": typeof lib_video;
  "lib/voice": typeof lib_voice;
  "lib/word": typeof lib_word;
  "lib/words": typeof lib_words;
  "lib/work": typeof lib_work;
  "lib/zip": typeof lib_zip;
  live: typeof live;
  mastra: typeof mastra;
  photon: typeof photon;
  races: typeof races;
  receipts: typeof receipts;
  reports: typeof reports;
  routes: typeof routes;
  runs: typeof runs;
  sentry: typeof sentry;
  visits: typeof visits;
  wishes: typeof wishes;
  workos: typeof workos;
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
