import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

/** Just after the free AI plan starts a new day (midnight in California, winter or summer). */
crons.daily("look at every tool again", { hourUTC: 8, minuteUTC: 10 }, internal.runs.daily);

/** A quote next to a stamp has to be fair, so it is never much more than a week old. */
crons.weekly(
  "read every promise again",
  { dayOfWeek: "friday", hourUTC: 7, minuteUTC: 20 },
  internal.claims.readAll,
);

/** Counts who else each page calls, on a quiet evening. It needs no AI. */
crons.weekly(
  "count the trackers again",
  { dayOfWeek: "friday", hourUTC: 19, minuteUTC: 10 },
  internal.visits.visitAll,
);

export default crons;
