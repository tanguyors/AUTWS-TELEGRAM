import TelegramBot from "node-telegram-bot-api";
import { config } from "../config.js";
import { createLogger } from "../utils/logger.js";
import type { SummaryData } from "../ai/summarizer.js";

const log = createLogger("telegram");

const bot = new TelegramBot(config.telegram.botToken, { polling: false });

function escapeMarkdown(text: string): string {
  return text.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, "\\$1");
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*]\s+/gm, "• ")
    .replace(/`([^`]+)`/g, "$1");
}

export async function sendSummary(summary: SummaryData): Promise<string> {
  const periodStr = `${summary.periodStart.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}–${summary.periodEnd.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
  const dateStr = summary.periodEnd.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

  const icons: Record<string, string> = {
    visa: "🛂",
    permits: "📋",
    real_estate: "🏠",
    other: "📎",
    spam: "🚫",
    unclassified: "❓",
  };

  const labels: Record<string, string> = {
    visa: "visa",
    permits: "permis",
    real_estate: "immobilier",
    other: "autre",
    spam: "spam",
    unclassified: "non classe",
  };

  let text = `📊 *Resume WhatsApp* — ${escapeMarkdown(dateStr)} \\(${escapeMarkdown(periodStr)}\\)\n`;
  text += `━━━━━━━━━━━━━━━━━━━\n`;
  text += `📨 ${summary.totalMessages} messages  \\|  👤 ${summary.newContacts} nouveaux contacts\n\n`;

  if (Object.keys(summary.byCategory).length > 0) {
    text += `*Categories*\n`;
    const sorted = Object.entries(summary.byCategory).sort((a, b) => b[1] - a[1]);
    for (const [cat, count] of sorted) {
      const label = labels[cat] || cat.replace(/_/g, " ");
      text += `${icons[cat] || "•"} ${escapeMarkdown(label)} — ${count}\n`;
    }
  }

  if (summary.urgentMessages.length > 0) {
    text += `\n🚨 *Urgent* \\(${summary.urgentMessages.length}\\)\n`;
    for (const urg of summary.urgentMessages.slice(0, 5)) {
      const body = urg.body.length > 120 ? urg.body.substring(0, 120) + "…" : urg.body;
      text += `› *${escapeMarkdown(urg.contact)}* — ${escapeMarkdown(body)}\n`;
    }
  }

  if (summary.highlights && summary.totalMessages > 0) {
    const clean = stripMarkdown(summary.highlights).trim();
    text += `\n💡 *Points cles*\n${escapeMarkdown(clean)}\n`;
  }

  try {
    const msg = await bot.sendMessage(config.telegram.chatId, text, {
      parse_mode: "MarkdownV2",
    });
    log.info(`Summary sent to Telegram (msg id: ${msg.message_id})`);
    return String(msg.message_id);
  } catch (err) {
    log.warn("MarkdownV2 failed, sending as plain text", err);
    const plainText = text.replace(/\\([_*\[\]()~`>#+\-=|{}.!])/g, "$1");
    const msg = await bot.sendMessage(config.telegram.chatId, plainText);
    return String(msg.message_id);
  }
}

export async function sendUrgentAlert(params: {
  contactName: string;
  body: string;
  category: string;
  timestamp: Date;
}): Promise<void> {
  const time = params.timestamp.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const catLabels: Record<string, string> = {
    visa: "visa", permits: "permis", real_estate: "immobilier", other: "autre", spam: "spam",
  };
  const catLabel = catLabels[params.category] || params.category;
  const text =
    `🚨 *Message WhatsApp URGENT*\n\n` +
    `*De:* ${escapeMarkdown(params.contactName)}\n` +
    `*Categorie:* ${escapeMarkdown(catLabel)}\n` +
    `*Heure:* ${escapeMarkdown(time)}\n\n` +
    `${escapeMarkdown(params.body.substring(0, 500))}`;

  try {
    await bot.sendMessage(config.telegram.chatId, text, { parse_mode: "MarkdownV2" });
    log.info(`Urgent alert sent for ${params.contactName}`);
  } catch {
    const plainText = text.replace(/\\([_*\[\]()~`>#+\-=|{}.!])/g, "$1");
    await bot.sendMessage(config.telegram.chatId, plainText);
  }
}
