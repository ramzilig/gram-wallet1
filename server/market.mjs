import { env, db, one, rows, log, check } from "./core.mjs";
import { notify, announceRates } from "./events.mjs";
export const coins = {
  TON: "the-open-network",
  USDT: "tether",
  BTC: "bitcoin",
  ETH: "ethereum",
  NOT: "notcoin",
  SOL: "solana",
  XRP: "ripple",
  DOGE: "dogecoin",
  BNB: "binancecoin",
  USDC: "usd-coin",
};
export function asset(s) {
  check(typeof s === "string" && Object.hasOwn(coins, s), "COIN");
  return s;
}
export const spans = { "1h": 1, "24h": 24, "7d": 168, "30d": 720, "1y": 8760 };
const hour = 3600000;
const cache = (k) => one("select * from cache where key=$1", [k]);
const store = (k, data) =>
  db.query(
    "insert into cache(key,data) values($1,$2) on conflict(key) do update set data=excluded.data,updated=now()",
    [k, JSON.stringify(data)],
  );
async function load(path) {
  const r = await fetch("https://api.coingecko.com/api/v3/coins/" + path, {
    signal: AbortSignal.timeout(11000),
    headers: env.COINGECKO_KEY
      ? { "x-cg-demo-api-key": env.COINGECKO_KEY }
      : {},
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  return r.json();
}
export const market = { prices: {}, updated: null, failed: true };
export function fresh(s) {
  const x = market.prices[s];
  return !market.failed && x && Math.abs(Date.now() - x.at) < 180000;
}
export async function snapshot(id, client = db) {
  const list = await rows(
    "select * from balances where uid=$1 and amount>0",
    [id],
    client,
  );
  if (list.some((x) => !fresh(x.asset))) return;
  const usd = list.reduce(
    (a, x) => a + Number(x.amount) * market.prices[x.asset].price,
    0,
  );
  await client.query("insert into snapshots(uid,usd) values($1,$2)", [id, usd]);
}
let loading = false,
  lastSample = 0;
export async function poll() {
  if (loading) return;
  loading = true;
  try {
    if (!market.updated) {
      const old = await cache("rates");
      if (old) {
        market.prices = old.data;
        market.updated = old.updated;
      }
    }
    const data = await load(
      "markets?vs_currency=usd&ids=" +
        Object.values(coins).join(",") +
        "&price_change_percentage=24h,7d&sparkline=true",
    );
    const prices = { ...market.prices };
    let count = 0;
    for (const [s, id] of Object.entries(coins)) {
      const x = data.find((d) => d.id === id);
      if (
        !x ||
        !Number.isFinite(x.current_price) ||
        x.current_price <= 0 ||
        !Date.parse(x.last_updated)
      )
        continue;
      if (prices[s] && prices[s].at > Date.parse(x.last_updated)) continue;
      prices[s] = {
        price: x.current_price,
        at: Date.parse(x.last_updated),
        daily:
          x.price_change_percentage_24h_in_currency ??
          x.price_change_percentage_24h,
        weekly: x.price_change_percentage_7d_in_currency,
        cap: x.market_cap,
        volume: x.total_volume,
        source: x.name,
        ticker: x.symbol.toUpperCase(),
        spark: x.sparkline_in_7d?.price || [],
      };
      count++;
    }
    if (!count) throw Error("No valid quotes");
    await store("rates", prices);
    Object.assign(market, { prices, updated: new Date(), failed: false });
    announceRates();
    if (Date.now() - lastSample >= 300000) {
      lastSample = Date.now();
      for (const { uid } of await rows(
        "select distinct uid from balances where amount>0",
      ))
        await snapshot(uid);
      await db.query(
        "delete from snapshots where at<now()-interval '366 days'",
      );
    }
    for (const [s, x] of Object.entries(prices)) {
      if (!fresh(s)) continue;
      const prev = await cache("alert" + s);
      if (!prev || Math.abs(x.price / prev.data - 1) >= 0.02) {
        await store("alert" + s, x.price);
        if (prev) {
          const pct = ((x.price / prev.data - 1) * 100).toFixed(2);
          for (const u of await rows(
            "select id from users where settings->'favorites' ? $1 and settings->>'rates'='true' and not blocked",
            [s],
          ))
            void notify(
              u.id,
              "rates",
              s + " изменился на " + pct + "%",
              s + " moved " + pct + "%",
              "coin/" + s,
            );
        }
      }
    }
  } catch (e) {
    market.failed = true;
    announceRates();
    await log("CoinGecko", e.message);
  } finally {
    loading = false;
  }
}
const pending = new Map(),
  failures = new Map();
export async function chart(s, range) {
  asset(s);
  check(Object.hasOwn(spans, range));
  const hours = spans[range],
    days = Math.ceil(hours / 24),
    k = s + ":" + days,
    old = await cache(k);
  let points = old?.data || [],
    stale = false;
  const ttl = days === 1 ? 60000 : days === 365 ? hour : 600000;
  if (!old || Date.now() - old.updated > ttl) {
    try {
      if (Date.now() - (failures.get(k) || 0) < 45000)
        throw Error("Retry later");
      if (!pending.has(k))
        pending.set(
          k,
          (async () => {
            try {
              const r = await load(
                coins[s] + "/market_chart?vs_currency=usd&days=" + days,
              );
              const pts = r.prices.filter(
                ([t, v]) => Number.isFinite(t) && Number.isFinite(v) && v > 0,
              );
              if (!pts.length) throw Error("Empty series");
              await store(k, pts);
              return pts;
            } catch (e) {
              failures.set(k, Date.now());
              await log("CoinGecko " + k, e.message);
              throw e;
            } finally {
              pending.delete(k);
            }
          })(),
        );
      points = await pending.get(k);
    } catch {
      stale = true;
    }
  }
  const last = points.at(-1)?.[0];
  return {
    points: points.filter((p) => p[0] >= last - hours * hour),
    stale: stale || !last || Date.now() - last > Math.max(ttl * 2, 900000),
  };
}
