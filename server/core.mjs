import pg from "pg";
import { readFileSync } from "node:fs";
import {
  randomBytes,
  createHmac,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
export const env = process.env,
  origin = env.ORIGIN || "http://localhost:3000",
  rpID = new URL(origin).hostname;
if (!env.DATABASE_URL || !env.APP_SECRET || env.APP_SECRET.length < 40)
  throw Error("Run npm run setup or configure DATABASE_URL and APP_SECRET");
if (
  new URL(origin).origin !== origin ||
  (!origin.startsWith("https://") && !["localhost", "127.0.0.1"].includes(rpID))
)
  throw Error("Set ORIGIN to exact HTTPS origin, without trailing slash");
const secret = Buffer.from(env.APP_SECRET, "base64url");
if (secret.length !== 32) throw Error("APP_SECRET must encode 32 bytes");
export const db = new pg.Pool({ connectionString: env.DATABASE_URL, max: 16 });
db.on("error", (e) => console.error("Database pool", e.code));
export async function migrate() {
  await db.query(
    readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
  );
}
export async function rows(sql, args = [], client = db) {
  return (await client.query(sql, args)).rows;
}
export async function one(...args) {
  return (await rows(...args))[0];
}
export async function tx(work) {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const x = await work(c);
    await c.query("COMMIT");
    return x;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export function check(v, msg = "INVALID", status = 400) {
  if (!v) throw Object.assign(Error(msg), { status, publicCode: msg });
}
export const digest = (x) =>
  createHmac("sha256", secret).update(x).digest("hex");
export function seal(obj) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", secret, iv);
  return Buffer.concat([
    iv,
    c.update(JSON.stringify(obj)),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64url");
}
export function unseal(str) {
  const b = Buffer.from(str, "base64url"),
    d = createDecipheriv("aes-256-gcm", secret, b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(b.subarray(12, -16)), d.final()]));
}
export const token = () => randomBytes(32).toString("base64url");
export function pin(v) {
  check(typeof v === "string" && /^\d{6}$/.test(v), "PIN");
  return hash(v, { memoryCost: 32768, timeCost: 3, secret });
}
export async function verifyPin(h, v) {
  return typeof v === "string" && /^\d{6}$/.test(v) && verify(h, v, { secret });
}
// TON-friendly-looking demo identifier (48 base64url characters).
// It is deliberately NOT a blockchain address and cannot receive on-chain funds.
export function address() {
  return "UQ" + randomBytes(34).toString("base64url");
}
export function addr(v) {
  const x = String(v).trim();
  check(/^(UQ[A-Za-z0-9_-]{46}|GD(-[A-Z0-9]{4}){3})$/.test(x), "ADDRESS");
  return x;
}
export function uuid(x) {
  check(
    typeof x === "string" &&
      /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x),
  );
  return x;
}
export function name(x) {
  check(
    typeof x === "string" && /^[\p{L}\p{N} ._-]{2,32}$/u.test(x.trim()),
    "NAME",
  );
  return x.trim();
}
export async function log(service, detail) {
  await db
    .query("INSERT INTO errors(service,detail) VALUES($1,$2)", [
      service,
      String(detail).slice(0, 150),
    ])
    .catch(() => console.warn(service));
}
export async function challenge(purpose, data, uid = null) {
  return (
    await one(
      "insert into challenges(purpose,uid,data) values($1,$2,$3) returning id",
      [purpose, uid, data],
    )
  ).id;
}
export async function consume(id, purpose, uid = null, c = db) {
  const item = await one(
    "delete from challenges where id=$1 and purpose=$2 and uid is not distinct from $3 and expires>now() returning data",
    [uuid(id), purpose, uid],
    c,
  );
  check(item, "EXPIRED");
  return item.data;
}
