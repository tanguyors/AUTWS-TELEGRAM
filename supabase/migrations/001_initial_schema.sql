-- contacts: WhatsApp contacts and groups
CREATE TABLE contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wa_id text UNIQUE NOT NULL,
  phone text,
  push_name text,
  is_group boolean DEFAULT false,
  group_name text,
  first_seen_at timestamptz DEFAULT now(),
  last_seen_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- messages: all incoming WhatsApp messages with AI classification
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES contacts(id),
  wa_message_id text UNIQUE NOT NULL,
  body text,
  media_type text,
  is_group_msg boolean DEFAULT false,
  sender_in_group text,
  category text,
  sentiment text,
  ai_confidence real,
  ai_raw_response jsonb,
  timestamp timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_messages_category ON messages(category);
CREATE INDEX idx_messages_timestamp ON messages(timestamp);
CREATE INDEX idx_messages_contact_id ON messages(contact_id);

-- summaries: periodic Telegram summary reports
CREATE TABLE summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  total_messages integer,
  new_contacts integer,
  by_category jsonb,
  urgent_messages jsonb,
  highlights text,
  telegram_message_id text,
  sent_at timestamptz,
  created_at timestamptz DEFAULT now()
);
