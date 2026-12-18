import Decimal from "decimal.js";
import {
  db,
  tx,
  check,
  one,
  rows,
  uuid,
  addr,
  challenge,
  consume,
} from "./core.mjs";
import { asset, market, fresh, snapshot, spans } from "./market.mjs";
import { notify } from "./events.mjs";
Decimal.set({ precision: 52, rounding: Decimal.ROUND_DOWN });
const fmt = (x) => new Decimal(x).toFixed();
export async function lookup(raw, self) {
  const a = addr(raw);
  check(a !== self.address, "SELF");
  const u = await one(
    "select name,address,avatar from users where address=$1 and not blocked",
    [a],
  );
  check(u, "NOT_FOUND", 404);
  return u;
}
const nonzero = (id, c = db) =>
  rows(
    "select asset,amount from balances where uid=$1 and amount>0 order by asset",
    [id],
    c,
  );
async function prepare(u, b) {
  const kind = b.kind,
    s = asset(b.asset);
  check(
    ["deposit", "withdraw", "transfer", "swap", "reset", "admin"].includes(
      kind,
    ),
  );
  const p = { kind, asset: s, account: u.address };
  let owner = u;
  if (kind === "admin") {
    check(u.admin, "DENIED", 403);
    owner = await one("select id,address from users where address=$1", [
      addr(b.account),
    ]);
    check(owner, "NOT_FOUND");
    p.account = owner.address;
    p.debit = b.debit === true;
  } else p.debit = kind !== "deposit";
  if (kind === "transfer") {
    const recipient = await lookup(b.destination, u);
    p.destination = recipient.address;
    p.name = recipient.name;
    p.note = String(b.note || "")
      .trim()
      .slice(0, 150);
  }
  if (kind === "reset" && b.all === true) {
    p.lines = await nonzero(u.id);
    check(p.lines.length, "FUNDS");
    p.asset = p.lines[0].asset;
    p.amount = p.lines[0].amount;
    p.until = Date.now() + 240000;
    return { ...p, id: await challenge("order", p, u.id) };
  }
  const bal = new Decimal(
    (
      await one("select amount from balances where uid=$1 and asset=$2", [
        owner.id,
        s,
      ])
    )?.amount || 0,
  );
  if (kind === "reset") {
    check(bal.gt(0), "FUNDS");
    p.amount = fmt(bal);
  } else {
    check(
      typeof b.amount === "string" &&
        /^\d{1,16}(\.\d{1,8})?$/.test(b.amount) &&
        new Decimal(b.amount).gt(0),
      "AMOUNT",
    );
    p.amount = fmt(b.amount);
  }
  if (p.debit) check(bal.gte(p.amount), "FUNDS");
  if (kind === "swap") {
    const t = asset(b.to);
    check(t !== s, "COIN");
    check(fresh(t) && fresh(s), "STALE");
    const rate = new Decimal(market.prices[s].price).div(
      market.prices[t].price,
    );
    const gross = rate.times(p.amount).toDecimalPlaces(8),
      fee = gross.times(".003").toDecimalPlaces(8);
    p.rate = rate.toSignificantDigits(12).toFixed();
    p.gross = fmt(gross);
    p.fee = fmt(fee);
    p.received = fmt(gross.minus(fee));
    p.to = t;
    check(+p.received > 0, "SMALL");
  }
  p.until = Date.now() + (kind === "swap" ? 30000 : 240000);
  return { ...p, id: await challenge("order", p, u.id) };
}
async function change(c, uid, s, delta) {
  await c.query(
    "insert into balances(uid,asset,amount) values($1,$2,0) on conflict do nothing",
    [uid, s],
  );
  const r = await c.query(
    "update balances set amount=amount+$3::numeric where uid=$1 and asset=$2 and amount+$3::numeric>=0",
    [uid, s, delta],
  );
  check(r.rowCount === 1, "FUNDS", 409);
}
async function commit(user, id) {
  // The order UUID doubles as a persistent per-actor idempotency key.
  return tx(async (c) => {
    await c.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [id]);
    const prior = await one(
      "select * from operations where actor=$1 and request=$2",
      [user.id, id],
      c,
    );
    if (prior) return { op: prior };
    const p = await consume(id, "order", user.id, c);
    check(Date.now() < p.until, "EXPIRED");
    const affected = await rows(
      "select id,address,blocked,admin from users where address=any($1) order by id for update",
      [[user.address, p.account, p.destination].filter(Boolean)],
      c,
    );
    const owner = affected.find((x) => x.address === p.account),
      other = affected.find((x) => x.address === p.destination),
      actor = affected.find((x) => x.id === user.id);
    check(actor && !actor.blocked && owner, "DENIED", 403);
    if (p.kind === "admin") check(actor.admin, "DENIED", 403);
    if (p.kind === "transfer")
      check(other && !other.blocked && other.id !== owner.id, "NOT_FOUND");
    if (p.lines) {
      const actual = await nonzero(owner.id, c);
      check(
        actual.length === p.lines.length &&
          actual.every(
            (x, i) =>
              x.asset === p.lines[i].asset && x.amount === p.lines[i].amount,
          ),
        "EXPIRED",
      );
      for (const x of actual.slice(1)) {
        await change(c, owner.id, x.asset, "-" + x.amount);
        await c.query(
          "insert into operations(actor,request,kind,source,asset,amount) values($1,gen_random_uuid(),'reset',$2,$3,$4)",
          [owner.id, owner.address, x.asset, x.amount],
        );
      }
    } else if (p.kind === "reset")
      check(
        new Decimal(
          (
            await one(
              "select amount from balances where uid=$1 and asset=$2",
              [owner.id, p.asset],
              c,
            )
          ).amount,
        ).eq(p.amount),
        "EXPIRED",
      );
    if (p.kind === "swap") check(fresh(p.asset) && fresh(p.to), "STALE");
    await change(c, owner.id, p.asset, (p.debit ? "-" : "") + p.amount);
    if (other) await change(c, other.id, p.asset, p.amount);
    if (p.to) await change(c, owner.id, p.to, p.received);
    const op = await one(
      "insert into operations(actor,request,kind,source,destination,asset,amount,received_asset,received,fee,note) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *",
      [
        user.id,
        id,
        p.kind,
        p.debit ? owner.address : null,
        other?.address || (!p.debit || p.to ? owner.address : null),
        p.asset,
        p.amount,
        p.to,
        p.received,
        p.fee,
        p.note,
      ],
      c,
    );
    await snapshot(owner.id, c);
    if (other) await snapshot(other.id, c);
    return { op, owner, other, p };
  });
}
export function ledger(app) {
  app.get("/api/lookup", async (req, res) =>
    res.json(await lookup(req.query.address, req.user)),
  );
  app.post("/api/orders", async (req, res) =>
    res.json(await prepare(req.user, req.body)),
  );
  app.post("/api/confirm", async (req, res) => {
    const { op, owner, other, p } = await commit(req.user, uuid(req.body.id));
    if (owner) {
      const amount = p.lines
        ? p.lines.map((x) => fmt(x.amount) + " " + x.asset).join(", ")
        : p.amount + " " + p.asset;
      if (other) {
        void notify(owner.id, "sent", "Отправлено " + amount, "Sent " + amount);
        void notify(
          other.id,
          "received",
          "Получено " + amount,
          "Received " + amount,
        );
      } else
        void notify(
          owner.id,
          "balance",
          "Баланс изменён · " + (p.debit ? "−" : "+") + amount,
          "Balance changed · " + (p.debit ? "−" : "+") + amount,
        );
    }
    res.json(op);
  });
  app.get("/api/portfolio", async (req, res) => {
    const span = req.query.span;
    check(Object.hasOwn(spans, span));
    const points = await rows(
      "select at,usd from snapshots where uid=$1 and at>now()-$2::int*interval '1 hour' order by at",
      [req.user.id, spans[span]],
    );
    const step = Math.max(1, Math.ceil(points.length / 500));
    res.json(
      points
        .filter((p, i) => i % step === 0 || i === points.length - 1)
        .map((p) => [p.at.getTime(), +p.usd]),
    );
  });
}
