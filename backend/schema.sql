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
    user_id INTEGER REFERENCES customers(id),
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
