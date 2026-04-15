import { createLogger } from "../utils/logger.js";
import { processMessage } from "../pipeline/processor.js";

const log = createLogger("listener");

export interface RawMessage {
  waMessageId: string;
  waId: string;
  pushName: string;
  body: string;
  mediaType: string | null;
  isGroup: boolean;
  groupName: string | null;
  senderInGroup: string | null;
  timestamp: Date;
}

export function attachListener(client: any) {
  client.on("message", async (msg: any) => {
    try {
      if (msg.fromMe) return;

      const chat = await msg.getChat();
      const contact = await msg.getContact();

      const raw: RawMessage = {
        waMessageId: msg.id._serialized,
        waId: msg.from,
        pushName: contact.pushname || contact.number || msg.from,
        body: msg.body || "",
        mediaType: msg.hasMedia ? (msg.type as string) : null,
        isGroup: chat.isGroup,
        groupName: chat.isGroup ? chat.name : null,
        senderInGroup: chat.isGroup ? (msg.author || null) : null,
        timestamp: new Date(msg.timestamp * 1000),
      };

      log.info(`Message from ${raw.pushName}: ${raw.body.substring(0, 50)}${raw.body.length > 50 ? "..." : ""}`);
      await processMessage(raw);
    } catch (err) {
      log.error("Error processing message", err);
    }
  });

  log.info("Message listener attached");
}
