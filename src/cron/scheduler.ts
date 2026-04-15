import cron from "node-cron";
import { config } from "../config.js";
import { generateSummary } from "../ai/summarizer.js";
import { sendSummary } from "../telegram/bot.js";
import { insertSummary } from "../db/summaries.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("scheduler");

let running = false;

async function runSummaryJob() {
  if (running) {
    log.warn("Summary job already running, skipping");
    return;
  }

  running = true;
  try {
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - 4 * 60 * 60 * 1000);

    log.info(`Generating summary for ${periodStart.toISOString()} - ${periodEnd.toISOString()}`);

    const summary = await generateSummary(periodStart, periodEnd);
    const telegramMessageId = await sendSummary(summary);

    await insertSummary({
      periodStart: summary.periodStart,
      periodEnd: summary.periodEnd,
      totalMessages: summary.totalMessages,
      newContacts: summary.newContacts,
      byCategory: summary.byCategory,
      urgentMessages: summary.urgentMessages,
      highlights: summary.highlights,
      telegramMessageId,
    });

    log.info("Summary job completed successfully");
  } catch (err) {
    log.error("Summary job failed", err);
  } finally {
    running = false;
  }
}

let task: cron.ScheduledTask | null = null;

export function startScheduler() {
  task = cron.schedule(config.summaryCron, runSummaryJob);
  log.info(`Summary scheduler started with cron: ${config.summaryCron}`);
}

export function stopScheduler() {
  task?.stop();
  log.info("Summary scheduler stopped");
}

export { runSummaryJob };
