import { supabase } from "./supabase.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("db:contacts");

export interface Contact {
  id: string;
  wa_id: string;
  phone: string | null;
  push_name: string | null;
  is_group: boolean;
  group_name: string | null;
  first_seen_at: string;
  last_seen_at: string;
}

export async function upsertContact(params: {
  waId: string;
  phone?: string;
  pushName?: string;
  isGroup?: boolean;
  groupName?: string;
}): Promise<Contact> {
  const { data: existing } = await supabase
    .from("contacts")
    .select("*")
    .eq("wa_id", params.waId)
    .single();

  if (existing) {
    const { data, error } = await supabase
      .from("contacts")
      .update({
        push_name: params.pushName ?? existing.push_name,
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (error) {
      log.error("Failed to update contact", error);
      throw error;
    }
    return data as Contact;
  }

  const { data, error } = await supabase
    .from("contacts")
    .insert({
      wa_id: params.waId,
      phone: params.phone,
      push_name: params.pushName,
      is_group: params.isGroup ?? false,
      group_name: params.groupName,
    })
    .select()
    .single();

  if (error) {
    log.error("Failed to insert contact", error);
    throw error;
  }

  log.info(`New contact: ${params.pushName || params.waId}`);
  return data as Contact;
}
