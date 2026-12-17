# New-something

## NORVEN menswear

Run `node backend/server.mjs` with Node.js 24 and open https://adi-store-p2xc.onrender.com/#shop. Checkout defaults to demo mode. Run `node backend/test.mjs` to test the payment adapter offline.

See [the setup and launch checklist](Checklist.md) for Stripe configuration and production requirements. This app needs a Node server and persistent SQLite storage.

## SQLite database

![Orders expand into order lines, which match inventory by product ID and size](docs/database.svg)

[SQLite schema](backend/schema.sql) · [Editable diagram](docs/database.dot)

The server loads the schema at startup. It uses `backend/store.sqlite` by default or the path set in `DB`. To try the schema separately, run `sqlite3 demo.sqlite < backend/schema.sql` from the repository root with SQLite 3.38 or newer.

- **orders** stores a JSON document in `data`. The unique pair `(guest, token)` prevents duplicate submissions on retries.
- **order_lines** is a read-only view. It expands each order’s `lines` array into one row per item. The dashed arrow shows a lookup by product ID and size. SQLite does not enforce it as a foreign key.
- **stock** tracks available units in `n` for each product and size. The server seeds new variants from [the catalog](backend/catalog.mjs) with 20 units each.

### Schema

```sql
CREATE TABLE IF NOT EXISTS stock (
    id   INTEGER,
    size TEXT,
    n    INTEGER,
    PRIMARY KEY (id, size)
);

CREATE TABLE IF NOT EXISTS orders (
    ref   TEXT PRIMARY KEY,
    guest TEXT,
    token TEXT,
    data  TEXT,
    UNIQUE (guest, token)
);

-- Project the JSON array into rows without duplicating order data.
CREATE VIEW IF NOT EXISTS order_lines AS
SELECT o.ref,
       item.key AS line_index,
       json_extract(item.value, '$.id') AS id,
       json_extract(item.value, '$.size') AS size,
       json_extract(item.value, '$.q') AS quantity
FROM orders AS o
CROSS JOIN json_each(o.data, '$.lines') AS item;
```

### Inspect order quantities and current stock

```sql
SELECT l.ref, l.id, l.size, l.quantity, s.n AS available_now
FROM order_lines AS l
LEFT JOIN stock AS s ON s.id = l.id AND s.size = l.size
ORDER BY l.ref, l.line_index;
```
