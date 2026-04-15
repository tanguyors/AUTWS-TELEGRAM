import "dotenv/config";

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    console.error(`Missing required env var: ${key}`);
    process.exit(1);
  }
  return value;
}

export const config = {
  supabase: {
    url: required("SUPABASE_URL"),
    serviceKey: required("SUPABASE_SERVICE_KEY"),
  },
  anthropic: {
    apiKey: required("ANTHROPIC_API_KEY"),
  },
  telegram: {
    botToken: required("TELEGRAM_BOT_TOKEN"),
    chatId: required("TELEGRAM_CHAT_ID"),
  },
  whatsapp: {
    sessionPath: process.env.WA_SESSION_PATH || "./.wwebjs_auth",
  },
  summaryCron: process.env.SUMMARY_CRON || "0 */4 * * *",
  logLevel: process.env.LOG_LEVEL || "info",
} as const;
