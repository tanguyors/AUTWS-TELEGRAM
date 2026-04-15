import type { RawMessage } from "../whatsapp/listener.js";
import { upsertContact } from "../db/contacts.js";
import { insertMessage } from "../db/messages.js";
import { classifyMessage } from "../ai/classifier.js";
import { sendUrgentAlert } from "../telegram/bot.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("pipeline");

export async function processMessage(raw: RawMessage): Promise<void> {
  try {
    const contact = await upsertContact({
      waId: raw.waId,
      pushName: raw.pushName,
      isGroup: raw.isGroup,
      groupName: raw.groupName ?? undefined,
    });

    let classification = null;
    if (raw.body && raw.body.trim().length > 0) {
      try {
        classification = await classifyMessage(raw.body);
      } catch (err) {
        log.warn("Classification failed, storing without category", err);
      }
    }

    const inserted = await insertMessage({
      contactId: contact.id,
      waMessageId: raw.waMessageId,
      body: raw.body || null,
      mediaType: raw.mediaType,
      isGroupMsg: raw.isGroup,
      senderInGroup: raw.senderInGroup,
      category: classification?.category ?? null,
      sentiment: classification?.sentiment ?? null,
      aiConfidence: classification?.confidence ?? null,
      aiRawResponse: classification,
      timestamp: raw.timestamp,
    });

    if (!inserted) return;

    if (classification?.sentiment === "urgent") {
      try {
        await sendUrgentAlert({
          contactName: raw.pushName,
          body: raw.body,
          category: classification.category,
          timestamp: raw.timestamp,
        });
      } catch (err) {
        log.warn("Failed to send urgent alert", err);
      }
    }

    log.info(
      `Processed: ${raw.pushName} | ${classification?.category ?? "no-category"} | ${classification?.sentiment ?? "no-sentiment"}`,
    );
  } catch (err) {
    log.error(`Failed to process message from ${raw.pushName}`, err);
  }
}
