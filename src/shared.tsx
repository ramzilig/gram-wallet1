import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Copy,
  LoaderCircle,
  Check,
  ShieldCheck,
} from "lucide-react";
export const assets: Record<string, string> = {
  TON: "Toncoin",
  USDT: "Tether",
  BTC: "Bitcoin",
  ETH: "Ethereum",
  NOT: "Notcoin",
  SOL: "Solana",
  XRP: "XRP",
  DOGE: "Dogecoin",
  BNB: "BNB",
  USDC: "USD Coin",
};
export const symbols = Object.keys(assets);
export type Point = [number, number];
export type Quote = {
  price: number;
  at: number;
  daily: number;
  weekly: number;
  cap: number;
  volume: number;
  source: string;
  ticker: string;
  spark: number[];
};
export type Operation = {
  id: string;
  kind: string;
  source: string;
  destination: string;
  asset: string;
  amount: string;
  received_asset?: string;
  received?: string;
  fee?: string;
  note?: string;
  created: string;
};
type Device = { id: string; device: string; created: string; push?: boolean };
export type User = {
  id: string;
  address: string;
  name: string;
  avatar: string;
  sid: string;
  admin: boolean;
  balances: Record<string, string>;
  history: Operation[];
  keys: Device[];
  devices: Device[];
  notices: {
    id: string;
    message: string;
    seen: boolean;
    created: string;
    route: string;
  }[];
  settings: Record<string, any>;
  vapid: string;
};
export type Translate = (ru: string, en: string) => string;
export type AppState = {
  u: User;
  t: Translate;
  en: boolean;
  dark: boolean;
  route: string;
  prices: Record<string, Quote>;
  failed: boolean;
  updated: string;
  refresh: () => Promise<void>;
  profile: (s: object) => Promise<void>;
  toast: (text: string) => void;
  go: (path: string) => void;
  theme: () => void;
  language: () => void;
  report: (e: unknown) => void;
};
export const Context = createContext<AppState>(null!);
export const useApp = () => useContext(Context);
export const fmt = (x: unknown, n = 8) =>
  x == null || !Number.isFinite(Number(x))
    ? "—"
    : Number(x).toLocaleString("en-US", { maximumFractionDigits: n });
export const money = (x?: number | null, price = false) =>
  x == null || !Number.isFinite(x)
    ? "—"
    : "$" +
      x.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: price && x < 10 ? 8 : 2,
      });
export const date = (s: string | number, en = false) =>
  new Date(s).toLocaleString(en ? "en-GB" : "ru-RU", {
    dateStyle: "short",
    timeStyle: "medium",
  });
export async function api(path: string, body?: object) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await r.json();
  if (!r.ok) {
    if (data.error === "AUTH") window.dispatchEvent(new Event("expired"));
    throw Error(data.error);
  }
  return data;
}
export const failures: Record<string, [string, string]> = {
  LOGIN: [
    "Неверный адрес или PIN. Проверьте доступ к аккаунту.",
    "Incorrect address, PIN or account unavailable.",
  ],
  PIN: ["Введите шесть цифр", "Enter six digits"],
  MATCH: ["PIN-коды не совпадают", "PINs do not match"],
  RECOVERY: [
    "Фраза Gram Demo не распознана",
    "Gram Demo phrase not recognized",
  ],
  WORDS: [
    "Слова не совпали. Проверьте свои записи.",
    "Words do not match. Check your notes.",
  ],
  NAME: ["Введите имя от 2 до 32 символов", "Enter a name of 2–32 characters"],
  ADDRESS: [
    "Нужен демо-адрес UQ… из 48 символов",
    "Enter a 48-character UQ… demo address",
  ],
  NOT_FOUND: [
    "Аккаунт не найден или заблокирован",
    "Account missing or blocked",
  ],
  SELF: ["Выберите другой кошелёк", "Choose another wallet"],
  FUNDS: ["Недостаточно средств", "Insufficient balance"],
  COIN: ["Выберите разные активы", "Select different assets"],
  STALE: [
    "Нет свежего курса. Обмен приостановлен.",
    "No fresh quote. Swap paused.",
  ],
  AMOUNT: [
    "Введите сумму больше нуля, до 8 знаков после запятой",
    "Enter a positive amount with up to 8 decimals",
  ],
  SMALL: ["Слишком маленькая сумма", "Amount too small"],
  EXPIRED: [
    "Срок истёк. Начните шаг заново.",
    "Expired. Please start this step again.",
  ],
  PASSKEY: ["Не удалось проверить ключ доступа", "Passkey verification failed"],
  PUSH: [
    "Проверьте разрешения и поддержку Push на устройстве",
    "Check push support and permission",
  ],
  ORIGIN: [
    "Проверьте адрес сайта в ORIGIN на сервере",
    "Check the ORIGIN server setting",
  ],
  SLOW: [
    "Слишком много попыток. Попробуйте позже.",
    "Too many attempts. Try later.",
  ],
  DENIED: ["Недостаточно прав", "Access denied"],
  AUTH: ["Войдите снова", "Please sign in"],
  INVALID: ["Проверьте данные", "Check your details"],
  SERVER: ["Ошибка сервера. Повторите запрос.", "Server error. Please retry."],
};
export function errorText(e: unknown, t: Translate) {
  if (e instanceof DOMException)
    return t(
      "Действие отменено или недоступно на этом устройстве",
      "Action cancelled or unavailable on this device",
    );
  return t(
    ...(failures[(e as Error)?.message] || [
      "Нет соединения с сервером. Повторите запрос.",
      "No server connection. Retry.",
    ]),
  );
}
export async function passkey(register: boolean) {
  const { id, options } = await api(
    register ? "key/start" : "auth/passkey",
    {},
  );
  const response = register
    ? await startRegistration({ optionsJSON: options })
    : await startAuthentication({ optionsJSON: options });
  await api(register ? "key/finish" : "auth/verify", { id, response });
}
export function useTask() {
  const [busy, set] = useState(false),
    { report } = useApp();
  return {
    busy,
    run: async (fn: () => Promise<unknown>) => {
      if (busy) return;
      set(true);
      try {
        await fn();
      } catch (e) {
        report(e);
      } finally {
        set(false);
      }
    },
  };
}
export function useLoad<T>(path: string, version: unknown = 0) {
  const [state, set] = useState<{ path: string; value?: T; error?: boolean }>({
      path: "",
    }),
    [retry, again] = useState(0);
  useEffect(() => {
    let live = true;
    api(path)
      .then((value) => live && set({ value, path }))
      .catch(() => live && set({ path, error: true }));
    return () => {
      live = false;
    };
  }, [path, retry, version]);
  const { t } = useApp();
  return {
    value: state.path === path ? state.value : undefined,
    loading:
      state.path === path && state.error ? (
        <button className="soft" onClick={() => again(retry + 1)}>
          {t("Повторить", "Retry")}
        </button>
      ) : (
        <LoaderCircle className="spin" />
      ),
  };
}
export function Back({
  to = "home",
  action,
}: {
  to?: string;
  action?: () => void;
}) {
  const { go, t } = useApp();
  return (
    <button
      className="circle"
      aria-label={t("Назад", "Back")}
      onClick={action || (() => go(to))}
    >
      <ArrowLeft />
    </button>
  );
}
export function Coin({ s }: { s: string }) {
  return (
    <img
      className="coin"
      src={"/coins/" + s + (s === "NOT" ? ".jpg" : ".png")}
      alt=""
    />
  );
}
export function Avatar({ user }: { user: Pick<User, "avatar" | "name"> }) {
  return (
    <span className={"avatar " + user.avatar}>
      {user.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
export function CopyButton({
  value,
  label,
}: {
  value: string;
  label?: string;
}) {
  const [done, set] = useState(false),
    { t, report } = useApp();
  return (
    <button
      type="button"
      className={label ? "soft" : "plain"}
      title={t("Скопировать", "Copy")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set(true);
          setTimeout(() => set(false), 1800);
        } catch (e) {
          report(e);
        }
      }}
    >
      {done ? <Check /> : <Copy />}
      {done && label ? t("Скопировано", "Copied") : label}
    </button>
  );
}
export function Address({ address }: { address: string }) {
  return (
    <span className="address">
      {address}
      <CopyButton value={address} />
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Demo() {
  const { t } = useApp();
  return (
    <div className="demo">
      <ShieldCheck size={17} />
      {t("Демо-режим · Без реальных средств", "Demo mode · No real funds")}
    </div>
  );
}
export function Pin({
  value,
  set,
  label,
}: {
  value: string;
  set: (s: string) => void;
  label: string;
}) {
  const [visible, show] = useState(false),
    { t } = useApp();
  return (
    <div className="pinInput">
      <label>
        {label}
        <input
          type={visible ? "text" : "password"}
          autoComplete="off"
          value={value}
          inputMode="numeric"
          maxLength={6}
          placeholder="••••••"
          onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      <button
        type="button"
        aria-pressed={visible}
        aria-label={t("Показать PIN", "Show PIN")}
        onClick={() => show(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <img alt="" src="/icon-192.png" />
      Gram Demo
    </div>
  );
}
