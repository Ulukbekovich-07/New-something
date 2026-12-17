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


## Customer accounts and administration

Customers can register with a name, email address, and password (minimum 10 characters), sign in, and log out. Passwords are stored as salted scrypt hashes, never as plain text. Login sessions use HTTP-only cookies and expire after 30 days. Orders placed while signed in are linked to the customer and appear in that customer's order history. Existing guest checkout remains available.

### Configure the store administrator on Render

Set these environment variables in the Render service dashboard. Do not commit real credentials to GitHub:

- \`ADMIN_EMAIL\` — administrator login email.
- \`ADMIN_PASSWORD\` — a strong, unique password (10–128 characters).
- \`ADMIN_NAME\` — optional display name; defaults to \`Store Administrator\`.

At startup, the server creates or updates the account matching \`ADMIN_EMAIL\` with the administrator role. Sign in on the website using those credentials, open the menu, and select **Admin · Customers** to view registered customer names, email addresses, registration dates, and order counts. Only an authenticated administrator can access this endpoint and page. Never share the administrator password with customers.

### Database and deployment notes

The database now includes customer accounts and sessions, plus a customer link on orders. Existing SQLite databases are upgraded automatically when the server starts. For Render persistent storage, set \`DB=/var/data/store.sqlite\` and attach a disk mounted at \`/var/data\`. The server creates the database directory if needed. Keep the persistent disk attached to retain accounts and orders across deployments. Production should use HTTPS so session cookies are marked Secure.
