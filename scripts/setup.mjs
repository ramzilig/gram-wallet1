import { generateVAPIDKeys } from "web-push";
import {
  randomBytes,
  scryptSync,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { existsSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

async function hidden(prompt) {
  if (!process.stdin.isTTY)
    throw Error(
      "Provide GRAM_VAULT_PASSWORD from a secret manager or use an interactive terminal",
    );
  process.stdout.write(prompt);
  const sink = new Writable({
    write(chunk, enc, done) {
      done();
    },
  });
  const rl = createInterface({
    input: process.stdin,
    output: sink,
    terminal: true,
  });
  try {
    return await rl.question("");
  } finally {
    rl.close();
    process.stdout.write("\n");
  }
}
const vault = ".data/keys.gd";
if (!existsSync(".env"))
  writeFileSync(
    ".env",
    [
      "ORIGIN=http://localhost:3000",
      "PORT=3000",
      "VAPID_CONTACT=mailto:admin@example.com",
      "TRUST_PROXY=0",
      "",
    ].join("\n"),
    { flag: "wx", mode: 0o600 },
  );
process.loadEnvFile();
if (
  !process.env.APP_SECRET ||
  !process.env.VAPID_PRIVATE ||
  !process.env.DB_PASSWORD
) {
  const first = !existsSync(vault);
  const password =
    process.env.GRAM_VAULT_PASSWORD ||
    (await hidden(
      first
        ? "Придумайте пароль для ключей сервера (от 12 символов)  "
        : "Пароль ключей сервера  ",
    ));
  if (password.length < 12) throw Error("Минимум 12 символов");
  if (
    first &&
    !process.env.GRAM_VAULT_PASSWORD &&
    password !== (await hidden("Повторите пароль  "))
  )
    throw Error("Пароли не совпадают");
  const bytes = first ? randomBytes(28) : readFileSync(vault);
  const key = scryptSync(password, bytes.subarray(0, 16), 32, {
    N: 65536,
    maxmem: 128 * 1024 * 1024,
  });
  const iv = bytes.subarray(16, 28);
  let settings;
  if (first) {
    const keys = generateVAPIDKeys(),
      random = () => randomBytes(32).toString("base64url");
    settings = {
      APP_SECRET: random(),
      DB_PASSWORD: random(),
      VAPID_PRIVATE: keys.privateKey,
      VAPID_PUBLIC: keys.publicKey,
    };
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      bytes,
      cipher.update(JSON.stringify(settings)),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    mkdirSync(".data", { recursive: true, mode: 0o700 });
    writeFileSync(vault, encrypted, { flag: "wx", mode: 0o600 });
    console.log("Created .data/keys.gd");
  } else {
    const cipher = createDecipheriv("aes-256-gcm", key, iv);
    cipher.setAuthTag(bytes.subarray(-16));
    try {
      settings = JSON.parse(
        Buffer.concat([cipher.update(bytes.subarray(28, -16)), cipher.final()]),
      );
    } catch {
      throw Error("Неверный пароль или повреждён файл .data/keys.gd");
    }
  }
  Object.assign(process.env, settings);
  key.fill(0);
}
delete process.env.GRAM_VAULT_PASSWORD;
