CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 address text UNIQUE NOT NULL CHECK(address ~ '^(UQ[A-Za-z0-9_-]{46}|GD(-[A-Z0-9]{4}){3})$'),
 name text NOT NULL, avatar text NOT NULL DEFAULT 'pink',
 pin text NOT NULL, recovery text UNIQUE NOT NULL,
 admin boolean NOT NULL DEFAULT false, blocked boolean NOT NULL DEFAULT false,
 settings jsonb NOT NULL DEFAULT '{}', created timestamptz NOT NULL DEFAULT now()
);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_address_check') THEN
    ALTER TABLE users DROP CONSTRAINT users_address_check;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_demo_address_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_demo_address_check
      CHECK(address ~ '^(UQ[A-Za-z0-9_-]{46}|GD(-[A-Z0-9]{4}){3})$');
  END IF;
END $$;
CREATE OR REPLACE FUNCTION lock_address() RETURNS trigger AS $$
BEGIN
 IF NEW.address <> OLD.address THEN RAISE EXCEPTION 'immutable address'; END IF;
 RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE OR REPLACE TRIGGER fixed_address BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION lock_address();
CREATE TABLE IF NOT EXISTS sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), uid uuid NOT NULL REFERENCES users,
 token text UNIQUE NOT NULL, device text NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 expires timestamptz NOT NULL DEFAULT now()+interval '30 days', push text, endpoint_hash text UNIQUE
);
CREATE INDEX IF NOT EXISTS user_sessions ON sessions(uid);
CREATE TABLE IF NOT EXISTS challenges (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), uid uuid REFERENCES users, purpose text NOT NULL,
 data jsonb NOT NULL, expires timestamptz NOT NULL DEFAULT now()+interval '5 min'
);
CREATE TABLE IF NOT EXISTS credentials (
 id text PRIMARY KEY, uid uuid NOT NULL REFERENCES users, key bytea NOT NULL,
 counter bigint NOT NULL, device text NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS balances(
 uid uuid REFERENCES users, asset text, amount numeric(36,8) NOT NULL CHECK(amount>=0),
 PRIMARY KEY(uid,asset)
);
CREATE TABLE IF NOT EXISTS operations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor uuid NOT NULL REFERENCES users,
 request uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('deposit','transfer','withdraw','swap','reset','admin')),
 source text REFERENCES users(address), destination text REFERENCES users(address),
 asset text NOT NULL, amount numeric(36,8) NOT NULL CHECK(amount>0),
 received_asset text, received numeric(36,8), fee numeric(36,8), note text,
 created timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(actor,request)
);
CREATE INDEX IF NOT EXISTS sent ON operations(source,created desc);
CREATE INDEX IF NOT EXISTS received ON operations(destination,created desc);
CREATE TABLE IF NOT EXISTS snapshots(uid uuid REFERENCES users, at timestamptz DEFAULT clock_timestamp(), usd numeric NOT NULL);
CREATE INDEX IF NOT EXISTS portfolio ON snapshots(uid,at desc);
CREATE TABLE IF NOT EXISTS cache (key text PRIMARY KEY, data jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS errors(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, service text, detail text, created timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS notices(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),uid uuid REFERENCES users, category text, message text, route text, created timestamptz DEFAULT now(), seen boolean DEFAULT false);
CREATE INDEX IF NOT EXISTS inbox ON notices(uid,created desc);
CREATE TABLE IF NOT EXISTS limits(key text PRIMARY KEY,tries int,until_at timestamptz);
