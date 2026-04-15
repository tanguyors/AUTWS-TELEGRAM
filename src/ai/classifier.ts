import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config.js";
import { retry } from "../utils/retry.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("classifier");

const anthropic = new Anthropic({ apiKey: config.anthropic.apiKey });

export interface Classification {
  category: "visa" | "permits" | "real_estate" | "other" | "spam";
  sentiment: "interested" | "question" | "complaint" | "neutral" | "urgent";
  confidence: number;
  reasoning: string;
}

const SYSTEM_PROMPT = `You are a message classifier for a Thai services company that offers:
1. VISA services (tourist, business, retirement, education visas, extensions, renewals)
2. PERMITS services (work permits, driving licenses, business licenses)
3. REAL ESTATE services (property rental, purchase, condo, house, land)

Classify the incoming WhatsApp message into ONE category and ONE sentiment.

Categories: visa, permits, real_estate, other, spam
Sentiments: interested (wants to buy/use a service), question (asking for info), complaint (unhappy), neutral (general chat), urgent (time-sensitive need)

Messages may be in Thai, English, French, or other languages. Classify based on content regardless of language.

Respond ONLY with valid JSON:
{"category": "...", "sentiment": "...", "confidence": 0.0-1.0, "reasoning": "brief explanation"}`;

export async function classifyMessage(body: string): Promise<Classification> {
  if (!body || body.trim().length === 0) {
    return { category: "other", sentiment: "neutral", confidence: 0, reasoning: "empty message" };
  }

  const result = await retry(async () => {
    const response = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 200,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: body }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```\s*$/i, "")
      .trim();
    return JSON.parse(cleaned) as Classification;
  }, "classify-message");

  log.debug(`Classified: ${result.category}/${result.sentiment} (${result.confidence})`, result.reasoning);
  return result;
}
