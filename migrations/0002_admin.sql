CREATE TABLE IF NOT EXISTS member_access (
 member_id INTEGER PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
 role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('member','support','manager')),
 suspended INTEGER NOT NULL DEFAULT 0 CHECK(suspended IN (0,1))
);
CREATE TABLE IF NOT EXISTS activity (
 id INTEGER PRIMARY KEY,
 member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
 event TEXT NOT NULL,
 detail TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS activity_member ON activity(member_id,id);
CREATE INDEX IF NOT EXISTS activity_time ON activity(created_at);
CREATE TABLE IF NOT EXISTS order_lines (
 order_id TEXT PRIMARY KEY REFERENCES demo_orders(id) ON DELETE CASCADE,
 items TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS order_snapshot BEFORE INSERT ON demo_orders
BEGIN
 INSERT INTO activity(member_id,event,detail) VALUES(NEW.member_id,'order',NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS cart_insert AFTER INSERT ON cart_items
BEGIN
 INSERT INTO activity(member_id,event,detail) VALUES(NEW.member_id,'add',NEW.item);
END;
CREATE TRIGGER IF NOT EXISTS cart_delete AFTER DELETE ON cart_items
BEGIN
 INSERT INTO activity(member_id,event,detail) VALUES(OLD.member_id,'remove',OLD.item);
END;
