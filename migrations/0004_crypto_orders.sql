CREATE TABLE IF NOT EXISTS crypto_orders (
 id TEXT PRIMARY KEY,
 member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 total_cents INTEGER NOT NULL CHECK(total_cents >= 1),
 currency TEXT NOT NULL CHECK(currency IN ('BTC','ETH','LTC')),
 destination TEXT NOT NULL,
 payment_amount TEXT NOT NULL,
 rate_eur TEXT NOT NULL,
 transaction_id TEXT,
 status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK(status IN ('awaiting_payment','pending','paid','rejected','expired')),
 items TEXT NOT NULL,
 files TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 verified_at TEXT,
 quote_expires_at INTEGER NOT NULL,
 last_checked_at INTEGER,
 confirmations INTEGER NOT NULL DEFAULT 0,
 verification_error TEXT,
 UNIQUE(currency,transaction_id)
);
CREATE INDEX IF NOT EXISTS crypto_orders_member ON crypto_orders(member_id,created_at);
CREATE INDEX IF NOT EXISTS crypto_orders_status ON crypto_orders(status,created_at);
CREATE TRIGGER IF NOT EXISTS crypto_order_clear AFTER UPDATE OF status ON crypto_orders
WHEN OLD.status IN ('awaiting_payment','expired') AND NEW.status='pending'
BEGIN
 DELETE FROM cart_items WHERE member_id=NEW.member_id AND item IN (
  SELECT json_extract(value,'$.key') FROM json_each(NEW.items)
 );
END;
