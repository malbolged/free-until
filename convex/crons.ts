import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

/** Early in the European morning, so the race is fresh when people wake up. */
crons.daily("look at every tool again", { hourUTC: 4, minuteUTC: 30 }, internal.runs.daily);

export default crons;
