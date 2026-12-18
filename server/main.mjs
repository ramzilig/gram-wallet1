import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import {
  env,
  origin,
  db,
  check,
  migrate,
  rows,
  one,
  name,
  addr,
  tx,
  log,
} from "./core.mjs";
import { market, poll, chart, asset } from "./market.mjs";
import { auth } from "./auth.mjs";
import { ledger } from "./ledger.mjs";
import { subscribe, sockets, disconnect, signal, vapid } from "./events.mjs";
await migrate();
const app = express();
if (env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": null,
        "img-src": ["'self'", "data:"],
        "connect-src": ["'self'", origin.replace("http", "ws")],
      },
    },
  }),
);
app.use(
  "/api",
  rateLimit({ limit: 300, windowMs: 60000, message: { error: "SLOW" } }),
  express.json({ limit: "32kb" }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET")
      check(
        req.headers.origin === origin &&
          req.is("application/json") &&
          req.body &&
          typeof req.body === "object",
        "ORIGIN",
        403,
      );
    next();
  },
);
app.get("/api/health", (req, res) => res.json({ ok: true }));
auth(app);
ledger(app);
subscribe(app);
app.get("/api/me", async (req, res) => {
  const { id, address, name, avatar, settings, sid, admin } = req.user;
  const [balances, history, keys, devices, notices] = await Promise.all([
    rows("select asset,amount from balances where uid=$1", [id]),
    rows(
      "select * from operations where source=$1 or destination=$1 order by created desc",
      [address],
    ),
    rows(
      "select id,device,created from credentials where uid=$1 order by created desc",
      [id],
    ),
    rows(
      "select id,device,created,push is not null as push from sessions where uid=$1 and expires>now() order by created desc",
      [id],
    ),
    rows("select * from notices where uid=$1 order by created desc limit 80", [
      id,
    ]),
  ]);
  res.json({
    id,
    address,
    name,
    avatar,
    settings,
    sid,
    admin,
    balances: Object.fromEntries(balances.map((b) => [b.asset, b.amount])),
    history,
    keys,
    devices,
    notices,
    vapid,
  });
});
app.get("/api/market", (req, res) => res.json(market));
app.get("/api/chart", async (req, res) =>
  res.json(await chart(req.query.asset, req.query.span)),
);
app.post("/api/profile", async (req, res) => {
  const b = req.body,
    settings = {};
  for (const k of [
    "dark",
    "system",
    "sent",
    "received",
    "balance",
    "rates",
    "security",
    "hidden",
  ])
    if (typeof b[k] === "boolean") settings[k] = b[k];
  if (b.lang) settings.lang = b.lang === "en" ? "en" : "ru";
  if (b.favorites) {
    check(Array.isArray(b.favorites) && b.favorites.length <= 10);
    settings.favorites = b.favorites.map(asset);
  }
  if (b.avatar)
    check(["sky", "pink", "gold", "mint", "purple", "ink"].includes(b.avatar));
  await db.query(
    "update users set name=coalesce($1,name),avatar=coalesce($2,avatar),settings=settings||$3::jsonb where id=$4",
    [
      b.name === undefined ? null : name(b.name),
      b.avatar || null,
      settings,
      req.user.id,
    ],
  );
  res.json({ ok: true });
  signal(req.user.id);
});
app.use("/api/admin", (req, res, next) => {
  check(req.user.admin, "DENIED", 403);
  next();
});
app.get("/api/admin", async (req, res) => {
  const users = await rows(
    "select u.id,address,name,admin,blocked,created,(select jsonb_object_agg(asset,amount::text) from balances where uid=u.id) balances from users u order by created desc",
  );
  res.json({
    users,
    history: await rows("select * from operations order by created desc"),
    errors: await rows("select * from errors order by created desc limit 100"),
  });
});
app.post("/api/admin/block", async (req, res) => {
  const u = await tx(async (c) => {
    const x = await one(
      "update users set blocked=$1 where address=$2 and not admin returning id",
      [req.body.block === true, addr(req.body.address)],
      c,
    );
    check(x, "DENIED", 403);
    if (req.body.block)
      await c.query("delete from sessions where uid=$1", [x.id]);
    return x;
  });
  signal(u.id);
  res.json({ ok: true });
});
app.use("/api", (req, res) => res.status(404).json({ error: "NOT_FOUND" }));
app.use((e, req, res, next) => {
  if (!e.publicCode && !e.status)
    void log(
      "API " + req.method + " " + (req.route?.path || ""),
      e.code || e.name,
    );
  res
    .status(e.status || 500)
    .json({ error: e.publicCode || (e.status ? "INVALID" : "SERVER") });
});
app.use(
  express.static("dist", {
    setHeaders: (res, path) => {
      if (path.endsWith(".html") || path.endsWith("sw.js"))
        res.set("Cache-Control", "no-cache");
    },
  }),
);
const server = app.listen(
  Number(env.PORT || 3000),
  env.BIND || "127.0.0.1",
  () => console.log("Gram Demo " + origin),
);
sockets(server);
const tasks = [];
if (env.NODE_ENV !== "test") {
  void poll();
  tasks.push(setInterval(poll, 60000));
}
tasks.push(
  setInterval(
    () =>
      db
        .query(
          "delete from challenges where expires<now();delete from sessions where expires<now();delete from limits where until_at<now();delete from errors where created<now()-interval '30 days'",
        )
        .catch(() => {}),
    600000,
  ),
);
export async function stop() {
  tasks.forEach(clearInterval);
  disconnect();
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await db.end();
}
