import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config.js";
import { getMessagesByPeriod, getNewContactsCount, type MessageRow } from "../db/messages.js";
import { supabase } from "../db/supabase.js";
import { retry } from "../utils/retry.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("summarizer");

const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });

export interface SummaryData {
  periodStart: Date;
  periodEnd: Date;
  totalMessages: number;
  newContacts: number;
  byCategory: Record<string, number>;
  urgentMessages: { contact: string; body: string; timestamp: string }[];
  highlights: string;
}

export async function generateSummary(periodStart: Date, periodEnd: Date): Promise<SummaryData> {
  const messages = await getMessagesByPeriod(periodStart, periodEnd);
  const newContacts = await getNewContactsCount(periodStart, periodEnd);

  const byCategory: Record<string, number> = {};
  const urgentMessages: { contact: string; body: string; timestamp: string }[] = [];
  const conversationsByContact: Record<string, MessageRow[]> = {};

  for (const msg of messages) {
    const cat = msg.category || "unclassified";
    byCategory[cat] = (byCategory[cat] || 0) + 1;

    if (msg.sentiment === "urgent") {
      urgentMessages.push({
        contact: msg.sender_in_group || msg.contact_id,
        body: (msg.body || "").substring(0, 200),
        timestamp: msg.timestamp,
      });
    }

    if (!conversationsByContact[msg.contact_id]) {
      conversationsByContact[msg.contact_id] = [];
    }
    conversationsByContact[msg.contact_id].push(msg);
  }

  const contactIds = Object.keys(conversationsByContact);
  const { data: contacts } = await supabase
    .from("contacts")
    .select("id, push_name, wa_id")
    .in("id", contactIds);

  const contactMap = new Map(
    (contacts ?? []).map((c: { id: string; push_name: string; wa_id: string }) => [c.id, c.push_name || c.wa_id]),
  );

  for (const urg of urgentMessages) {
    urg.contact = contactMap.get(urg.contact) || urg.contact;
  }

  const conversationSummaries = Object.entries(conversationsByContact).map(([contactId, msgs]) => ({
    contact: contactMap.get(contactId) || contactId,
    messageCount: msgs.length,
    messages: msgs.map((m) => ({
      body: (m.body || "").substring(0, 300),
      category: m.category,
      sentiment: m.sentiment,
      time: m.timestamp,
    })),
  }));

  if (messages.length === 0) {
    return {
      periodStart,
      periodEnd,
      totalMessages: 0,
      newContacts,
      byCategory,
      urgentMessages,
      highlights: "No messages received during this period.",
    };
  }

  const highlights = await retry(async () => {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 1000,
      system: `Tu es un assistant business intelligence pour une societe de services en Thailande (visa, permis, immobilier).
Redige un resume narratif concis EN FRANCAIS de l'activite WhatsApp pour la periode donnee.

REGLES DE FORMATAGE IMPORTANTES:
- Sortie en TEXTE BRUT UNIQUEMENT. Pas de markdown, pas d'asterisques (**), pas de hashtags (#), pas de tirets en debut de ligne.
- NE REPETE PAS les stats (nombre de messages, categories) — elles sont affichees separement au-dessus de ton texte.
- Structure: 2-4 paragraphes courts separes par une ligne vide.
- Commence directement par les insights. Pas de titre, pas d'en-tete.
- Focus sur: leads chauds (qui et pourquoi), demandes urgentes (quelle action), patterns notables.
- Utilise des connecteurs simples: "Egalement,", "A noter,", "Action requise:".
- Reste sous 200 mots. Sois direct et oriente business.`,
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            period: `${periodStart.toISOString()} to ${periodEnd.toISOString()}`,
            totalMessages: messages.length,
            newContacts,
            byCategory,
            urgentCount: urgentMessages.length,
            conversations: conversationSummaries,
          }),
        },
      ],
    });

    return response.content[0].type === "text" ? response.content[0].text : "";
  }, "generate-summary");

  log.info(`Summary generated: ${messages.length} messages, ${newContacts} new contacts`);

  return {
    periodStart,
    periodEnd,
    totalMessages: messages.length,
    newContacts,
    byCategory,
    urgentMessages,
    highlights,
  };
}
