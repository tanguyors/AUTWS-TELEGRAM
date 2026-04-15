import { runSummaryJob } from "../cron/scheduler.js";

runSummaryJob().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
