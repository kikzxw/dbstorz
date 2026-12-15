CREATE TABLE members (
 id INTEGER PRIMARY KEY,
 username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 salt TEXT NOT NULL,
 password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY,
 member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX session_expiry ON sessions(expires_at);
CREATE TABLE cart_items (
 member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 item TEXT NOT NULL,
 PRIMARY KEY(member_id,item)
);
CREATE TABLE demo_orders (
 id TEXT PRIMARY KEY,
 member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 total_cents INTEGER NOT NULL,
 files TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX orders_member ON demo_orders(member_id);
CREATE TABLE attempts (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX attempt_expiry ON attempts(expires_at);
CREATE TRIGGER checkout_clear AFTER INSERT ON demo_orders
BEGIN
 DELETE FROM cart_items WHERE member_id=NEW.member_id;
END;
