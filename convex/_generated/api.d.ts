/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as anchor from "../anchor.js";
import type * as daytona from "../daytona.js";
import type * as lib_gate from "../lib/gate.js";
import type * as lib_judge from "../lib/judge.js";
import type * as lib_page from "../lib/page.js";
import type * as lib_robots from "../lib/robots.js";
import type * as lib_samples from "../lib/samples.js";
import type * as lib_stamps from "../lib/stamps.js";
import type * as lib_words from "../lib/words.js";
import type * as mastra from "../mastra.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  anchor: typeof anchor;
  daytona: typeof daytona;
  "lib/gate": typeof lib_gate;
  "lib/judge": typeof lib_judge;
  "lib/page": typeof lib_page;
  "lib/robots": typeof lib_robots;
  "lib/samples": typeof lib_samples;
  "lib/stamps": typeof lib_stamps;
  "lib/words": typeof lib_words;
  mastra: typeof mastra;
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

export declare const components: {};
