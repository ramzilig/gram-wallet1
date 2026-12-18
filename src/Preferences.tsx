import { useState, useRef, useEffect } from "react";
import {
  Paintbrush,
  ChevronRight,
  UserRound,
  Languages,
  ChevronLeft,
  Check,
  Fingerprint,
  MonitorSmartphone,
  LogOut,
  Bell,
  Search,
  Smartphone,
  Lock,
  Trash2,
} from "lucide-react";
import {
  useApp,
  api,
  Address,
  Pin,
  Avatar,
  passkey,
  useTask,
  date,
  Empty,
  fmt,
  useLoad,
  Operation,
} from "./shared";
import { Shiny, useEffects, setEffect } from "./Motion";
import { HistoryPage } from "./Transfers";
function device(ua: string) {
  const os =
    ["iPhone", "iPad", "Android", "Windows", "Macintosh", "Linux"].find((x) =>
      ua.includes(x),
    ) || "Device";
  const app =
    ["Edg", "Firefox", "Chrome", "Safari"].find((x) => ua.includes(x)) ||
    "Browser";
  return os + " · " + app;
}
function Switch({
  value,
  toggle,
  label,
}: {
  value: boolean;
  toggle: () => void;
  label: string;
}) {
  return (
    <button
      className="between switch"
      role="switch"
      aria-checked={value}
      onClick={toggle}
    >
      {label}
      <i />
    </button>
  );
}
async function push(vapid: string) {
  if (
    !vapid ||
    !("Notification" in window) ||
    !("PushManager" in window) ||
    !("serviceWorker" in navigator)
  )
    throw Error("PUSH");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw Error("PUSH");
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(Error("PUSH")), 6000),
    ),
  ]);
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapid,
    }));
  await api("push", { sub: sub.toJSON() });
}
export function Preferences() {
  const { u, profile, t, en, language, toast, refresh, go, route } = useApp();
  const { busy, run } = useTask(),
    [name, setName] = useState(u.name),
    [avatar, setAvatar] = useState(u.avatar),
    [old, current] = useState(""),
    [pin, setPin] = useState(""),
    [repeat, again] = useState("");
  const here = u.devices.find((d) => d.id === u.sid)?.push;
  const save = (fn: () => Promise<unknown>) =>
    run(async () => {
      await fn();
      await refresh();
      toast(t("Сохранено", "Saved"));
    });
  const keys = !!window.PublicKeyCredential && isSecureContext;
  const off = async (sid: string) => {
    await api("push", { sid });
    if (sid === u.sid && "serviceWorker" in navigator)
      await (
        await navigator.serviceWorker.getRegistration()
      )?.pushManager
        .getSubscription()
        .then((s) => s?.unsubscribe());
  };
  const sections = [
    [
      "profile",
      UserRound,
      "purple",
      t("Профиль", "Profile"),
      t("Имя и аватар", "Name and avatar"),
    ],
    [
      "appearance",
      Paintbrush,
      "sky",
      t("Внешний вид", "Appearance"),
      t("Тема, анимация и карта", "Theme, motion and card"),
    ],
    [
      "security",
      Lock,
      "mint",
      t("Безопасность", "Security"),
      t("Ключи доступа и PIN", "Passkeys and PIN"),
    ],
    [
      "push",
      Bell,
      "pink",
      t("Уведомления", "Notifications"),
      t("Системные уведомления", "System notifications"),
    ],
    [
      "devices",
      MonitorSmartphone,
      "ink",
      t("Активные устройства", "Active devices"),
      device(navigator.userAgent),
    ],
    [
      "install",
      Smartphone,
      "gold",
      t("На главный экран", "Install on phone"),
      t("Установка на iOS и Android", "Install on iOS and Android"),
    ],
  ] as const;
  const page = route.split("/")[1];
  if (!sections.some((x) => x[0] === page && page !== "appearance"))
    return (
      <div className="narrow settingsIndex stack">
        <div className="profileHeader">
          <button onClick={() => go("settings/profile")}>
            <Avatar user={u} />
          </button>
          <h2>{u.name}</h2>
          <Address address={u.address} />
        </div>
        <div className="panel settingsRows">
          {sections.map(([key, Icon, color, label, hint]) => (
            <button
              key={key}
              className="row"
              onClick={() => go(key === "appearance" ? key : "settings/" + key)}
            >
              <i className={color}>
                <Icon />
              </i>
              <span className="grow">
                <strong>{label}</strong>
                <small>{hint}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
        <div className="panel settingsRows">
          <button className="row" onClick={language}>
            <i className="sky">
              <Languages />
            </i>
            <span className="grow">
              <strong>{t("Язык", "Language")}</strong>
            </span>
            {en ? "English" : "Русский"}
            <ChevronRight />
          </button>
        </div>
        <button
          className="soft neg"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api("logout", {});
              go("home");
              window.dispatchEvent(new Event("expired"));
            })
          }
        >
          <LogOut />
          {t("Выйти из аккаунта", "Sign out")}
        </button>
      </div>
    );
  return (
    <div className="narrow stack settings">
      <button className="plain prev" onClick={() => go("settings")}>
        <ChevronLeft />
        {t("Назад", "Back")}
      </button>
      {page === "profile" && (
        <section className="panel stack">
          <h3>{t("Профиль", "Profile")}</h3>
          <div className="line">
            <Avatar user={{ avatar, name }} />
            <Address address={u.address} />
          </div>
          <small>ID · {u.id}</small>
          <div className="line colors">
            {["sky", "purple", "mint", "ink", "gold", "pink"].map((c) => (
              <button
                key={c}
                aria-label={c}
                aria-pressed={c === avatar}
                className={"avatar " + c}
                onClick={() => setAvatar(c)}
              />
            ))}
          </div>
          <label>
            {t("Имя", "Name")}
            <input
              value={name}
              maxLength={32}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            className="soft"
            disabled={busy}
            onClick={() => save(() => api("profile", { name, avatar }))}
          >
            {t("Сохранить профиль", "Save profile")}
          </button>
        </section>
      )}
      {page === "security" && (
        <section className="panel stack">
          <h3 className="line">
            <Lock />
            {t("Безопасность", "Security")}
          </h3>
          <p>
            {t(
              "Способ проверки выбирает устройство. Gram Demo не получает биометрические данные.",
              "Your device verifies you. Gram Demo never receives biometric data.",
            )}
          </p>
          {u.keys.map((k) => (
            <div className="between" key={k.id}>
              <span>
                {device(k.device)}
                <small>{date(k.created, en)}</small>
              </span>
              <button
                className="neg"
                onClick={() => save(() => api("key/remove", { id: k.id }))}
              >
                {t("Отключить", "Remove")}
              </button>
            </div>
          ))}
          {keys ? (
            <button
              className="soft"
              disabled={busy}
              onClick={() => save(() => passkey(true))}
            >
              <Fingerprint />
              {t("Подключить биометрию", "Set up biometrics")}
            </button>
          ) : (
            <p>
              {t(
                "WebAuthn недоступен. Проверьте HTTPS и браузер.",
                "WebAuthn unavailable. Check HTTPS and browser.",
              )}
            </p>
          )}
          <details>
            <summary>{t("Изменить PIN", "Change PIN")}</summary>
            <div className="stack">
              <Pin
                value={old}
                set={current}
                label={t("Текущий PIN", "Current PIN")}
              />
              <Pin value={pin} set={setPin} label={t("Новый PIN", "New PIN")} />
              <Pin
                value={repeat}
                set={again}
                label={t("Повторите PIN", "Repeat PIN")}
              />
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  save(async () => {
                    if (repeat !== pin) throw Error("MATCH");
                    await api("pin", { old, pin });
                    current("");
                    again("");
                    setPin("");
                  })
                }
              >
                {t(
                  "Сохранить и отключить другие сеансы",
                  "Save and end other sessions",
                )}
              </button>
            </div>
          </details>
        </section>
      )}
      {page === "push" && (
        <section className="panel stack">
          <h3 className="line">
            <Bell />
            {t("Уведомления", "Notifications")}
          </h3>
          <button
            className={here ? "soft" : "primary"}
            disabled={busy}
            onClick={() => save(() => (here ? off(u.sid) : push(u.vapid)))}
          >
            {here
              ? t("Отключить Push на устройстве", "Disable push here")
              : t("Включить Push на устройстве", "Enable push here")}
          </button>
          {here && (
            <button
              className="plain"
              onClick={() =>
                run(async () => {
                  await api("push/test", {});
                  toast(
                    t(
                      "Запрос принят службой Push",
                      "Push service accepted request",
                    ),
                  );
                })
              }
            >
              {t("Отправить тест", "Send test")}
            </button>
          )}
          {(
            [
              ["received", t("Входящие переводы", "Incoming transfers")],
              ["sent", t("Исходящие переводы", "Sent transfers")],
              ["balance", t("Изменения баланса", "Balance changes")],
              ["security", t("События безопасности", "Security events")],
              [
                "rates",
                t(
                  "Избранные монеты · изменение от 2%",
                  "Favorites · price move ≥ 2%",
                ),
              ],
            ] as const
          ).map(([k, label]) => {
            const on = u.settings[k] ?? k !== "rates";
            return (
              <Switch
                key={k}
                value={on}
                label={label}
                toggle={() => run(() => profile({ [k]: !on }))}
              />
            );
          })}
        </section>
      )}
      {page === "devices" && (
        <section className="panel stack">
          <h3 className="line">
            <MonitorSmartphone />
            {t("Активные устройства", "Active devices")}
          </h3>
          {u.devices.map((d) => (
            <div key={d.id} className="stack compact">
              <div className="between">
                <span>
                  <strong>{device(d.device)}</strong>
                  <small>
                    {date(d.created, en)}
                    {d.push ? " · Push" : ""}
                  </small>
                </span>
                {d.id === u.sid ? (
                  <small className="pos">
                    {t("Это устройство", "This device")}
                  </small>
                ) : (
                  <button
                    title={t("Завершить сеанс", "End session")}
                    className="neg"
                    onClick={() => save(() => api("logout", { sid: d.id }))}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
              {d.push && d.id !== u.sid && (
                <button className="plain" onClick={() => save(() => off(d.id))}>
                  {t("Отключить Push", "Disable push")}
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      {page === "install" && (
        <section className="panel stack">
          <h3 className="line">
            <Smartphone />
            {t("На главный экран", "Install on phone")}
          </h3>
          <p>
            {t(
              "На iPhone откройте сайт в Safari → «Поделиться» → «На экран Домой». На Android выберите «Установить приложение» в меню Chrome. Запустите с иконки и включите Push в настройках уведомлений.",
              "On iPhone use Safari → Share → Add to Home Screen. On Android select Install app in Chrome. Open from the icon and enable push in Notifications.",
            )}
          </p>
        </section>
      )}
    </div>
  );
}
export function Appearance() {
  const { u, go, t, dark, profile, report } = useApp();
  const fx = useEffects(),
    roll = useRef<HTMLDivElement>(null);
  const names = [
    t("Лазурь", "Azure"),
    t("Ирис", "Iris"),
    t("Лагуна", "Lagoon"),
    t("Рассвет", "Dawn"),
  ];
  function slide(index: number, instant = false) {
    const deck = roll.current!,
      card = deck.children[index] as HTMLElement;
    if (!card) return;
    deck.scrollTo({
      left: card.offsetLeft - (deck.clientWidth - card.offsetWidth) / 2,
      behavior: instant || fx.still ? "instant" : "smooth",
    });
  }
  useEffect(() => {
    slide(fx.color, true);
  }, []);
  const mode = u.settings.system ? "system" : dark ? "dark" : "light";
  return (
    <div className="appearance stack narrow">
      <button
        className="plain prev"
        aria-label={t("Назад", "Back")}
        onClick={() => go("settings")}
      >
        <ChevronLeft />
        {t("Назад", "Back")}
        <strong>{t("Внешний вид", "Appearance")}</strong>
      </button>
      <div className="panel stack">
        <h3>{t("Тема", "Theme")}</h3>
        <div className="modes">
          {["light", "system", "dark"].map((v, i) => (
            <button
              key={v}
              aria-pressed={mode === v}
              onClick={() =>
                profile({ system: v === "system", dark: v === "dark" }).catch(
                  report,
                )
              }
            >
              <i className={"mode " + v}>
                <b />
                <em />
                <b />
              </i>
              {
                [
                  t("Светлая", "Light"),
                  t("Системная", "System"),
                  t("Тёмная", "Dark"),
                ][i]
              }
            </button>
          ))}
        </div>
      </div>
      <h3>{t("Карта кошелька", "Wallet card")}</h3>
      <div
        className="roll"
        ref={roll}
        onScroll={(e) => {
          const deck = e.currentTarget;
          const middle = deck.scrollLeft + deck.clientWidth / 2;
          Array.from(deck.children).forEach((el, i) => {
            const a = el as HTMLElement;
            if (
              Math.abs(middle - a.offsetLeft - a.offsetWidth / 2) < 3 &&
              i !== fx.color
            )
              setEffect("Color", String(i));
          });
        }}
      >
        {names.map((name, i) => (
          <button
            key={name}
            onClick={() => {
              setEffect("Color", String(i));
              slide(i);
            }}
            aria-pressed={fx.color === i}
          >
            <Shiny color={i} className="sample">
              <span>Gram Demo</span>
              <strong>{name}</strong>
              <span>{i === fx.color ? <Check /> : null}</span>
            </Shiny>
          </button>
        ))}
      </div>
      <div className="bullets">
        {names.map((name, i) => (
          <button
            aria-label={name}
            key={i}
            aria-pressed={i === fx.color}
            onClick={() => {
              setEffect("Color", String(i));
              slide(i);
            }}
          >
            <i />
          </button>
        ))}
      </div>
      <div className="panel stack">
        <Switch
          label={t("Анимации", "Animations")}
          value={fx.motion}
          toggle={() => setEffect("Motion", fx.motion ? "off" : "on")}
        />
        <Switch
          label={t("3D-эффект карты", "3D card effect")}
          value={fx.tilt}
          toggle={() => setEffect("Tilt", fx.tilt ? "off" : "on")}
        />
        <Switch
          label={t("Мерцание звёзд", "Star sparkles")}
          value={fx.stars}
          toggle={() => setEffect("Stars", fx.stars ? "off" : "on")}
        />
        <small>
          {fx.motion && fx.still
            ? t("Система ограничивает движение.", "Your system limits motion.")
            : t(
                "Цвет карты и эффекты сохраняются на этом устройстве.",
                "Card color and effects are saved on this device.",
              )}
        </small>
      </div>
    </div>
  );
}
type AdminData = {
  users: {
    address: string;
    id: string;
    name: string;
    balances: Record<string, string>;
    admin: boolean;
    blocked: boolean;
  }[];
  history: Operation[];
  errors: { id: string; service: string; detail: string; created: string }[];
};
export function Admin() {
  const { t, en, go } = useApp(),
    [tab, set] = useState(0),
    [q, query] = useState(""),
    [revision, reload] = useState(0),
    { run, busy } = useTask();
  const { value: data, loading } = useLoad<AdminData>("admin", revision);
  if (!data) return loading;
  const accounts = data.users.filter((x) =>
    (x.address + " " + x.name).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="segments">
        {[
          t("Аккаунты", "Accounts"),
          t("Операции", "Activity"),
          t("Ошибки API", "API errors"),
        ].map((s, i) => (
          <button
            key={s}
            className={tab === i ? "active" : ""}
            onClick={() => {
              set(i);
              reload(revision + 1);
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <div className="search">
            <Search />
            <input
              placeholder={t("Адрес или имя", "Address or name")}
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </div>
          {!accounts.length && <Empty>{t("Нет записей", "No accounts")}</Empty>}
          {accounts.map((x) => (
            <section className="panel stack" key={x.id}>
              <div className="between">
                <h3>{x.name}</h3>
                <span>
                  {x.admin
                    ? "Admin"
                    : x.blocked
                      ? t("Заблокирован", "Blocked")
                      : t("Активен", "Active")}
                </span>
              </div>
              <Address address={x.address} />
              <small>ID · {x.id}</small>
              <strong>
                {Object.entries(x.balances || {})
                  .map(([s, n]) => fmt(n) + " " + s)
                  .join(" · ") || "0"}
              </strong>
              <div className="line wrap">
                <button
                  className="soft"
                  onClick={() => go("adjust/" + x.address)}
                >
                  {t("Изменить баланс", "Adjust funds")}
                </button>
                {!x.admin && (
                  <button
                    disabled={busy}
                    className="neg"
                    onClick={() =>
                      run(async () => {
                        await api("admin/block", {
                          address: x.address,
                          block: !x.blocked,
                        });
                        reload(revision + 1);
                      })
                    }
                  >
                    {x.blocked
                      ? t("Разблокировать", "Unblock")
                      : t("Заблокировать", "Block")}
                  </button>
                )}
              </div>
            </section>
          ))}
        </>
      ) : tab === 1 ? (
        <HistoryPage items={data.history} />
      ) : (
        <section className="panel stack">
          {!data.errors.length && <Empty>{t("Ошибок нет", "No errors")}</Empty>}
          {data.errors.map((x) => (
            <div key={x.id}>
              {x.service} · {x.detail}
              <small>{date(x.created, en)}</small>
            </div>
          ))}
        </section>
      )}
      <button className="plain" onClick={() => reload(revision + 1)}>
        {t("Обновить", "Refresh")}
      </button>
    </div>
  );
}
