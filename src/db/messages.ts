import { supabase } from "./supabase.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("db:messages");

export interface MessageRow {
  id: string;
  contact_id: string;
  wa_message_id: string;
  body: string | null;
  media_type: string | null;
  is_group_msg: boolean;
  sender_in_group: string | null;
  category: string | null;
  sentiment: string | null;
  ai_confidence: number | null;
  ai_raw_response: unknown;
  timestamp: string;
}

export interface InsertMessage {
  contactId: string;
  waMessageId: string;
  body: string | null;
  mediaType: string | null;
  isGroupMsg: boolean;
  senderInGroup: string | null;
  category: string | null;
  sentiment: string | null;
  aiConfidence: number | null;
  aiRawResponse: unknown;
  timestamp: Date;
}

export async function insertMessage(msg: InsertMessage): Promise<MessageRow | null> {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      contact_id: msg.contactId,
      wa_message_id: msg.waMessageId,
      body: msg.body,
      media_type: msg.mediaType,
      is_group_msg: msg.isGroupMsg,
      sender_in_group: msg.senderInGroup,
      category: msg.category,
      sentiment: msg.sentiment,
      ai_confidence: msg.aiConfidence,
      ai_raw_response: msg.aiRawResponse,
      timestamp: msg.timestamp.toISOString(),
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      log.debug(`Duplicate message skipped: ${msg.waMessageId}`);
      return null;
    }
    log.error("Failed to insert message", error);
    throw error;
  }

  return data as MessageRow;
}

export async function getMessagesByPeriod(start: Date, end: Date): Promise<MessageRow[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .gte("timestamp", start.toISOString())
    .lte("timestamp", end.toISOString())
    .order("contact_id")
    .order("timestamp");

  if (error) {
    log.error("Failed to fetch messages by period", error);
    throw error;
  }

  return (data ?? []) as MessageRow[];
}

export async function getNewContactsCount(start: Date, end: Date): Promise<number> {
  const { count, error } = await supabase
    .from("contacts")
    .select("*", { count: "exact", head: true })
    .gte("first_seen_at", start.toISOString())
    .lte("first_seen_at", end.toISOString());

  if (error) {
    log.error("Failed to count new contacts", error);
    throw error;
  }

  return count ?? 0;
}
