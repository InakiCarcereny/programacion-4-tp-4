CREATE TABLE IF NOT EXISTS mesas (
    id     SERIAL PRIMARY KEY,
    numero INTEGER NOT NULL UNIQUE
);

INSERT INTO mesas (numero)
SELECT n FROM generate_series(1, 10) AS n
ON CONFLICT (numero) DO NOTHING;

ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS mesa_id INTEGER REFERENCES mesas(id);

CREATE INDEX IF NOT EXISTS idx_pedidos_mesa_id ON pedidos(mesa_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON mesas TO origen_app;
GRANT USAGE, SELECT ON SEQUENCE mesas_id_seq TO origen_app;