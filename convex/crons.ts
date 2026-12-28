import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("mark stuck messages as failed", { minutes: 15 }, internal.automation.failStuckEvents, {});

export default crons;
