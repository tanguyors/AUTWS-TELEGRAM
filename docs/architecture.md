# Architecture & Infrastructure

## Overview
WhatsApp monitoring bot that observes incoming messages, classifies them via AI, stores them in Supabase, and sends periodic summaries to Telegram.

## Stack
- **Runtime**: Node.js + TypeScript (ES2022, NodeNext modules)
- **WhatsApp**: whatsapp-web.js (Puppeteer headless, LocalAuth session persistence)
- **AI**: Claude API — Haiku (classification), Sonnet (summaries)
- **Database**: Supabase (PostgreSQL) — tables: contacts, messages, summaries
- **Telegram**: node-telegram-bot-api (send-only, no polling)
- **Scheduling**: node-cron (default: every 4 hours)

## Data Flow
```
WhatsApp message → listener (normalize) → processor:
  1. Upsert contact
  2. Dedup by wa_message_id
  3. Classify via Haiku (category + sentiment)
  4. Store in messages table
  5. If urgent → immediate Telegram alert

Every 4h (cron):
  1. Query messages from period
  2. Aggregate stats + group by contact
  3. Generate narrative via Sonnet
  4. Send formatted summary to Telegram
  5. Persist summary row
```

## Commands
```bash
npm run dev          # Start with tsx (development)
npm run build        # Compile TypeScript
npm run start        # Run compiled JS (production)
npm run test:smoke   # Verify Supabase + Anthropic + Telegram connectivity
```
