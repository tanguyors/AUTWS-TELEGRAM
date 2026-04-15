import { config } from "./config.js";
import { createWhatsAppClient } from "./whatsapp/client.js";
import { attachListener } from "./whatsapp/listener.js";
import { startScheduler, stopScheduler } from "./cron/scheduler.js";
import { createLogger } from "./utils/logger.js";

const log = createLogger("main");

async function main() {
  log.info("Starting WhatsApp Monitor Bot...");
  log.info(`Summary cron: ${config.summaryCron}`);

  const client = createWhatsAppClient();

  client.on("ready", () => {
    attachListener(client);
    startScheduler();
    log.info("Bot is fully operational");
  });

  const shutdown = async () => {
    log.info("Shutting down...");
    stopScheduler();
    try {
      await client.destroy();
    } catch {
      // ignore
    }
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await client.initialize();
}

main().catch((err) => {
  log.error("Fatal error", err);
  process.exit(1);
});
