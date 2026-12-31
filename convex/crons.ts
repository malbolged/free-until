import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

/** Just after the free AI plan starts a new day (midnight in California, winter or summer). */
crons.daily("look at every tool again", { hourUTC: 8, minuteUTC: 10 }, internal.runs.daily);

export default crons;
