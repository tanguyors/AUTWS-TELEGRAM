import { config } from "../config.js";
import { supabase } from "../db/supabase.js";
import Anthropic from "@anthropic-ai/sdk";
import TelegramBot from "node-telegram-bot-api";
import { createLogger } from "./logger.js";

const log = createLogger("smoke-test");

async function smokeTest() {
  let passed = 0;
  let failed = 0;

  try {
    const { error } = await supabase.from("contacts").select("id").limit(1);
    if (error) throw error;
    log.info("Supabase: OK");
    passed++;
  } catch (err) {
    log.error("Supabase: FAIL", err);
    failed++;
  }

  try {
    const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });
    const resp = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 10,
      messages: [{ role: "user", content: "ping" }],
    });
    if (resp.content.length > 0) {
      log.info("Anthropic API: OK");
      passed++;
    }
  } catch (err) {
    log.error("Anthropic API: FAIL", err);
    failed++;
  }

  try {
    const bot = new TelegramBot(config.telegram.botToken, { polling: false });
    await bot.sendMessage(config.telegram.chatId, "Smoke test: bot is connected.");
    log.info("Telegram: OK");
    passed++;
  } catch (err) {
    log.error("Telegram: FAIL", err);
    failed++;
  }

  log.info(`\nResults: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

smokeTest();
