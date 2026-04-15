import { supabase } from "./supabase.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("db:summaries");

export interface SummaryRow {
  id: string;
  period_start: string;
  period_end: string;
  total_messages: number;
  new_contacts: number;
  by_category: Record<string, number>;
  urgent_messages: unknown[];
  highlights: string;
  telegram_message_id: string | null;
  sent_at: string | null;
}

export async function insertSummary(params: {
  periodStart: Date;
  periodEnd: Date;
  totalMessages: number;
  newContacts: number;
  byCategory: Record<string, number>;
  urgentMessages: unknown[];
  highlights: string;
  telegramMessageId?: string;
}): Promise<SummaryRow> {
  const { data, error } = await supabase
    .from("summaries")
    .insert({
      period_start: params.periodStart.toISOString(),
      period_end: params.periodEnd.toISOString(),
      total_messages: params.totalMessages,
      new_contacts: params.newContacts,
      by_category: params.byCategory,
      urgent_messages: params.urgentMessages,
      highlights: params.highlights,
      telegram_message_id: params.telegramMessageId,
      sent_at: params.telegramMessageId ? new Date().toISOString() : null,
    })
    .select()
    .single();

  if (error) {
    log.error("Failed to insert summary", error);
    throw error;
  }

  log.info(`Summary saved for ${params.periodStart.toISOString()} - ${params.periodEnd.toISOString()}`);
  return data as SummaryRow;
}
