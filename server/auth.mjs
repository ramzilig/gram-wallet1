import { randomInt } from "node:crypto";
import * as wa from "@simplewebauthn/server";
import { rateLimit } from "express-rate-limit";
import {
  db,
  one,
  rows,
  tx,
  check,
  addr,
  name,
  address,
  pin,
  verifyPin,
  token,
  digest,
  uuid,
  origin,
  rpID,
  challenge,
  consume,
} from "./core.mjs";
import { notify, session, signal } from "./events.mjs";
const dictionary =
  "бархат янтарь север юг волна парус облако луна фонарь заяц скала утро лист сапфир река город рыба зима озеро мята окно лес маяк арбуз луч искра море песок яблоко радуга мост чайка крыло туман коралл лотос перо закат комета флаг сосна поезд книга дождь глина шар звезда степь бухта берёза ветер роса гора почта вишня осень космос воск панда графит маяк лента вьюга лимон робот сойка орбита дом снег кольцо корабль дельфин замок слива кедр пчела лёд лучик муза берлога сосулька изумруд белка песня весна облачко кит лодка капля воздух гранит ромашка заря камень фиалка солнце водопад чай море дуб компас песец цветок сова ель лайм радуга сахар кофе утка фея хвоя пламя мостик арка малина гриб орёл ракушка лампа мостовая угол ключ ольха тополь яблоня сад лиса пихта пудра лаванда тигр рефлекс радуга порт гроза хрусталь небо кошка".split(
    " ",
  );
function sample(items, n) {
  const pool = [...new Set(items)];
  return Array.from(
    { length: n },
    () => pool.splice(randomInt(pool.length), 1)[0],
  );
}
const words = (x) => String(x).trim().toLowerCase().split(/\s+/).join(" ");
const secure = {
  sameSite: "strict",
  httpOnly: true,
  path: "/",
  secure: origin.startsWith("https:"),
};
function device(req) {
  return String(req.headers["user-agent"] || "Browser").slice(0, 190);
}
async function enter(req, res, user, security = true) {
  const value = token();
  await tx(async (c) => {
    const current = await one(
      "select pin,blocked from users where id=$1 for update",
      [user.id],
      c,
    );
    check(!current.blocked && current.pin === user.pin, "LOGIN", 401);
    if (req.credential)
      check(
        await one(
          "select id from credentials where id=$1 and uid=$2",
          [req.credential, user.id],
          c,
        ),
        "LOGIN",
        401,
      );
    await c.query("insert into sessions(uid,token,device) values($1,$2,$3)", [
      user.id,
      digest(value),
      device(req),
    ]);
  });
  res
    .cookie("gd", value, { ...secure, maxAge: 30 * 86400000 })
    .json({ address: user.address });
  if (security)
    void notify(
      user.id,
      "security",
      "Новый вход в Gram Demo",
      "New sign-in to Gram Demo",
      "settings",
    );
}
export async function guard(req, res, next) {
  req.user = await session(req);
  check(req.user, "AUTH", 401);
  next();
}
async function checkLogin(u, v) {
  check(u && !u.blocked, "LOGIN", 401);
  const limit = await one(
    "insert into limits values($1,1,now()+interval '10 minutes') on conflict(key) do update set tries=case when limits.until_at<now() then 1 else limits.tries+1 end,until_at=case when limits.until_at<now() then excluded.until_at else limits.until_at end returning tries",
    [u.address],
  );
  check(limit.tries <= 8, "SLOW", 429);
  check(await verifyPin(u.pin, v), "LOGIN", 401);
  await db.query("delete from limits where key=$1", [u.address]);
}
const limit = rateLimit({
  windowMs: 60000,
  limit: 35,
  message: { error: "SLOW" },
});
export function auth(app) {
  app.use("/api/auth", limit);
  app.post("/api/auth/create", async (req, res) => {
    const phrase = sample(dictionary, 12),
      indices = sample([...phrase.keys()], 3).sort((a, b) => a - b);
    const data = {
      name: name(req.body.name),
      recovery: digest("gd:" + phrase.join(" ")),
      answers: digest(indices.map((i) => phrase[i]).join(" ")),
      settings: {
        lang: req.body.lang === "en" ? "en" : "ru",
        dark: !!req.body.dark,
      },
    };
    res.json({ phrase, indices, id: await challenge("words", data) });
  });
  app.post("/api/auth/words", async (req, res) => {
    const { answers, ...data } = await consume(req.body.id, "words");
    check(answers === digest(words(req.body.answers)), "WORDS");
    res.json({ id: await challenge("signup", data) });
  });
  app.post("/api/auth/register", async (req, res) => {
    const hash = await pin(req.body.pin);
    const data = await consume(req.body.id, "signup");
    const u = await one(
      "insert into users(address,name,pin,recovery,settings) values($1,$2,$3,$4,$5) returning *",
      [address(), data.name, hash, data.recovery, data.settings],
    );
    await db.query("insert into snapshots(uid,usd) values($1,0)", [u.id]);
    await enter(req, res, u, false);
  });
  app.post("/api/auth/login", async (req, res) => {
    const u = await one("select * from users where address=$1", [
      addr(req.body.address),
    ]);
    await checkLogin(u, req.body.pin);
    await enter(req, res, u);
  });
  app.post("/api/auth/recover", async (req, res) => {
    const phrase = words(req.body.phrase);
    check(
      phrase.split(" ").length === 12 &&
        phrase.split(" ").every((w) => dictionary.includes(w)),
      "RECOVERY",
    );
    const hash = await pin(req.body.pin);
    const u = await tx(async (c) => {
      const found = await one(
        "update users set pin=$1 where recovery=$2 and not blocked returning *",
        [hash, digest("gd:" + phrase)],
        c,
      );
      check(found, "RECOVERY", 401);
      for (const table of ["credentials", "sessions", "challenges"])
        await c.query("delete from " + table + " where uid=$1", [found.id]);
      await c.query("delete from limits where key=$1", [found.address]);
      return found;
    });
    signal(u.id);
    await enter(req, res, u, false);
    void notify(
      u.id,
      "security",
      "Доступ восстановлен. Устройства отключены",
      "Access restored. Devices disconnected",
      "settings",
    );
  });
  app.post("/api/auth/passkey", async (req, res) => {
    const options = await wa.generateAuthenticationOptions({
      rpID,
      userVerification: "required",
    });
    res.json({
      options,
      id: await challenge("login", { expectedChallenge: options.challenge }),
    });
  });
  const common = {
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  };
  app.post("/api/auth/verify", async (req, res) => {
    const expected = await consume(req.body.id, "login"),
      response = req.body.response;
    const key = await one("select * from credentials where id=$1", [
      response?.id,
    ]);
    check(key, "PASSKEY", 401);
    const r = await wa
      .verifyAuthenticationResponse({
        ...common,
        ...expected,
        response,
        credential: {
          id: key.id,
          publicKey: new Uint8Array(key.key),
          counter: Number(key.counter),
        },
      })
      .catch(() => null);
    check(r?.verified, "PASSKEY", 401);
    const ok = await db.query(
      "update credentials set counter=$1 where id=$2 and counter=$3",
      [r.authenticationInfo.newCounter, key.id, key.counter],
    );
    check(ok.rowCount, "PASSKEY");
    req.credential = key.id;
    await enter(
      req,
      res,
      await one("select * from users where id=$1", [key.uid]),
    );
  });
  app.use("/api", guard);
  app.post("/api/key/start", async (req, res) => {
    const u = req.user;
    const options = await wa.generateRegistrationOptions({
      rpName: "Gram Demo",
      rpID,
      userID: new TextEncoder().encode(u.id),
      userName: u.address,
      userDisplayName: u.name,
      attestationType: "none",
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "required",
        userVerification: "required",
      },
      excludeCredentials: await rows(
        "select id from credentials where uid=$1",
        [u.id],
      ),
    });
    res.json({
      options,
      id: await challenge(
        "key",
        { expectedChallenge: options.challenge },
        u.id,
      ),
    });
  });
  app.post("/api/key/finish", async (req, res) => {
    const u = req.user,
      expected = await consume(req.body.id, "key", u.id);
    const r = await wa
      .verifyRegistrationResponse({
        ...common,
        ...expected,
        response: req.body.response,
      })
      .catch(() => null);
    check(r?.verified, "PASSKEY");
    const key = r.registrationInfo.credential;
    await db.query("insert into credentials values($1,$2,$3,$4,$5,default)", [
      key.id,
      u.id,
      Buffer.from(key.publicKey),
      key.counter,
      device(req),
    ]);
    res.json({ ok: true });
    void notify(
      u.id,
      "security",
      "Добавлен ключ доступа",
      "Passkey added",
      "settings",
    );
  });
  app.post("/api/key/remove", async (req, res) => {
    await db.query("delete from credentials where uid=$1 and id=$2", [
      req.user.id,
      req.body.id,
    ]);
    res.json({ ok: true });
    void notify(
      req.user.id,
      "security",
      "Ключ доступа удалён",
      "Passkey removed",
      "settings",
    );
  });
  app.post("/api/pin", limit, async (req, res) => {
    const u = req.user;
    await checkLogin(u, req.body.old);
    const hash = await pin(req.body.pin);
    await tx(async (c) => {
      const ok = await c.query(
        "update users set pin=$1 where id=$2 and pin=$3",
        [hash, u.id, u.pin],
      );
      check(ok.rowCount, "EXPIRED");
      await c.query("delete from sessions where uid=$1 and id<>$2", [
        u.id,
        u.sid,
      ]);
    });
    res.json({ ok: true });
    void notify(u.id, "security", "PIN-код изменён", "PIN changed", "settings");
  });
  app.post("/api/logout", async (req, res) => {
    const id = uuid(req.body.sid || req.user.sid);
    await db.query("delete from sessions where id=$1 and uid=$2", [
      id,
      req.user.id,
    ]);
    if (id === req.user.sid) res.clearCookie("gd", secure);
    signal(req.user.id);
    res.json({ ok: true });
  });
}
