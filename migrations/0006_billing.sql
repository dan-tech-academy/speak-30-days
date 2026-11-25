ALTER TABLE users ADD COLUMN polar_pro_until INTEGER;
ALTER TABLE users ADD COLUMN sepay_pro_until INTEGER;
ALTER TABLE users ADD COLUMN polar_customer_id TEXT;
ALTER TABLE users ADD COLUMN polar_subscription_id TEXT;
ALTER TABLE users ADD COLUMN polar_event_at INTEGER;

CREATE TABLE billing_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK(plan IN ('monthly', 'yearly')),
  amount_vnd INTEGER NOT NULL,
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('pending', 'paid')),
  created_at INTEGER NOT NULL,
  paid_at INTEGER,
  sepay_transaction_id INTEGER UNIQUE
);

CREATE INDEX billing_orders_by_user_created_at ON billing_orders(user_id, created_at);

CREATE TABLE billing_events (
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  PRIMARY KEY(provider, event_id)
);

CREATE TABLE coaching_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

CREATE INDEX coaching_usage_by_user_created_at ON coaching_usage(user_id, created_at);
