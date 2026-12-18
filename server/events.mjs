import { WebSocketServer } from "ws";
import * as webpush from "web-push";
import {
  env,
  origin,
  rows,
  one,
  seal,
  unseal,
  digest,
  check,
  log,
  db,
  uuid,
} from "./core.mjs";
import { parseCookie } from "cookie";
export const vapid = (env.VAPID_PRIVATE && env.VAPID_PUBLIC) || "";
if (vapid) webpush.setVapidDetails(env.VAPID_CONTACT, vapid, env.VAPID_PRIVATE);
export async function session(req) {
  const cookie = parseCookie(req.headers.cookie || "").gd;
  if (cookie)
    return one(
      "select u.*,s.id as sid from sessions s join users u on s.uid=u.id where token=$1 and expires>now() and not blocked",
      [digest(cookie)],
    );
}
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
export function sockets(server) {
  server.on("upgrade", async (req, socket, head) => {
    socket.on("error", () => socket.destroy());
    if (req.url != "/ws" || req.headers.origin !== origin)
      return socket.destroy();
    const user = await session(req).catch(() => null);
    if (!user) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.uid = user.id;
      ws.on("error", () => ws.terminate());
      ws.send("refresh");
    });
  });
}
export function disconnect() {
  for (const ws of wss.clients) ws.terminate();
}
export function announceRates() {
  for (const ws of wss.clients) if (ws.readyState === 1) ws.send("rates");
}
export function signal(uid) {
  for (const ws of wss.clients)
    if (ws.uid === uid && ws.readyState === 1) ws.send("refresh");
}
export function subscribe(app) {
  app.post("/api/push", async (req, res) => {
    const { sub, sid } = req.body;
    if (sub) {
      check(
        vapid && typeof sub.endpoint === "string" && sub.endpoint.length < 3000,
        "PUSH",
      );
      let url;
      try {
        url = new URL(sub.endpoint);
      } catch {
        check(false, "PUSH");
      }
      const allowed = [
        "fcm.googleapis.com",
        "web.push.apple.com",
        "updates.push.services.mozilla.com",
        "push.services.mozilla.com",
        "wns.windows.com",
        "notify.windows.com",
      ];
      check(
        url.protocol === "https:" &&
          !url.port &&
          !url.username &&
          !url.password &&
          allowed.some(
            (h) => url.hostname === h || url.hostname.endsWith("." + h),
          ),
        "PUSH",
      );
      check(
        typeof sub.keys?.auth === "string" &&
          typeof sub.keys.p256dh === "string" &&
          Buffer.from(sub.keys.auth, "base64url").length === 16 &&
          Buffer.from(sub.keys.p256dh, "base64url").length === 65,
        "PUSH",
      );
      const key = digest(url.href);
      await db.query(
        "update sessions set push=null,endpoint_hash=null where endpoint_hash=$1",
        [key],
      );
      await db.query(
        "update sessions set push=$1,endpoint_hash=$2 where id=$3",
        [seal({ endpoint: url.href, keys: sub.keys }), key, req.user.sid],
      );
    } else
      await db.query(
        "update sessions set push=null,endpoint_hash=null where uid=$1 and id=$2",
        [req.user.id, uuid(sid)],
      );
    res.json({ ok: true });
  });
  app.post("/api/push/test", async (req, res) => {
    const s = await one("select id,push from sessions where id=$1", [
      req.user.sid,
    ]);
    check(
      s?.push &&
        (await deliver(s, {
          title: "Gram Demo",
          body: "Проверка уведомлений · Test",
          route: "settings",
        })),
      "PUSH",
      502,
    );
    res.json({ ok: true });
  });
  app.post("/api/seen", async (req, res) => {
    await db.query("update notices set seen=true where uid=$1", [req.user.id]);
    res.json({ ok: true });
  });
}
async function deliver(s, payload) {
  try {
    await webpush.sendNotification(unseal(s.push), JSON.stringify(payload), {
      TTL: 3600,
      timeout: 8000,
    });
    return true;
  } catch (e) {
    if ([404, 410].includes(e.statusCode))
      await db.query(
        "update sessions set push=null,endpoint_hash=null where id=$1 and push=$2",
        [s.id, s.push],
      );
    await log("Push", e.statusCode || e.code || "delivery error");
    return false;
  }
}
export async function notify(id, category, ru, en, route = "history") {
  try {
    const u = await one(
      "select settings from users where id=$1 and not blocked",
      [id],
    );
    if (!u) return;
    if (u.settings[category] === false) {
      signal(id);
      return;
    }
    const message = u.settings.lang === "en" ? en : ru;
    await db.query(
      "insert into notices(uid,category,message,route) values($1,$2,$3,$4)",
      [id, category, message, route],
    );
    signal(id);
    if (vapid)
      for (const s of await rows(
        "select id,push from sessions where uid=$1 and push is not null and expires>now()",
        [id],
      ))
        await deliver(s, { title: "Gram Demo · DEMO", body: message, route });
  } catch (e) {
    await log("Events", e.code || "notify");
  }
}
