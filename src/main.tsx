import { useState, useEffect, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig, AnimatePresence } from "framer-motion";
import {
  Search,
  PanelsTopLeft,
  Wallet,
  ChartNoAxesCombined,
  History,
  Settings,
  ShieldCheck,
  Bell,
  Moon,
  Sun,
  LoaderCircle,
  X,
  ArrowLeftRight,
  Inbox,
} from "lucide-react";
import {
  api,
  Context,
  User,
  Quote,
  AppState,
  Brand,
  useApp,
  Avatar,
  Demo,
  errorText,
  Empty,
  date,
  assets,
} from "./shared";
import { Welcome } from "./Welcome";
import { Home, Market, CoinPage } from "./Markets";
import { OrderPage, Receive, HistoryPage } from "./Transfers";
import { Preferences, Admin, Appearance } from "./Preferences";
import "./styles.css";
import "./motion.css";
import { Sheet, useEffects, glide } from "./Motion";
const current = () => location.hash.slice(1) || "home";
function App() {
  const [route, setRoute] = useState(current),
    [u, user] = useState<User | null>(null),
    [state, status] = useState("loading"),
    [message, setMessage] = useState(""),
    [en, english] = useState(localStorage.gdLang === "en"),
    [dark, night] = useState(localStorage.gdDark !== "false");
  const [market, quotes] = useState<{
    prices: Record<string, Quote>;
    failed: boolean;
    updated: string;
  }>({ prices: {}, failed: true, updated: "" });
  const time = useRef(0),
    seq = useRef(0),
    lastNotice = useRef("");
  const t = (ru: string, enText: string) => (en ? enText : ru);
  const toast = useCallback((s: string) => {
    setMessage(s);
    clearTimeout(time.current);
    time.current = window.setTimeout(() => setMessage(""), 3600);
  }, []);
  const go = (s: string) => {
    location.hash = s;
  };
  const report = (e: unknown) => toast(errorText(e, t));
  const refresh = useCallback(async () => {
    const id = ++seq.current;
    const data: User = await api("me");
    if (seq.current !== id) return;
    if (
      lastNotice.current &&
      data.notices[0] &&
      !data.notices[0].seen &&
      data.notices[0].id !== lastNotice.current
    )
      toast(data.notices[0].message);
    lastNotice.current = data.notices[0]?.id || "none";
    user(data);
    localStorage.gdAddress = data.address;
    english(data.settings.lang === "en");
    night(
      data.settings.system
        ? matchMedia("(prefers-color-scheme: dark)").matches
        : !!data.settings.dark,
    );
    status("ready");
  }, [toast]);
  const profile = async (s: object) => {
    await api("profile", s);
    await refresh();
  };
  useEffect(() => {
    const change = () => {
      setRoute(current());
      window.scrollTo(0, 0);
    };
    const out = () => {
      seq.current++;
      user(null);
      setMessage("");
      lastNotice.current = "";
      status("ready");
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("expired", out);
    refresh().catch((e) => {
      if (e.message !== "AUTH") status("error");
    });
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("expired", out);
    };
  }, [refresh]);
  useEffect(() => {
    localStorage.gdLang = en ? "en" : "ru";
    localStorage.gdDark = String(dark);
    document.documentElement.lang = en ? "en" : "ru";
    document.documentElement.classList.toggle("dark", dark);
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", dark ? "#000000" : "#f5f8ff");
  }, [dark, en]);
  useEffect(() => {
    if (!u) return;
    let active = true,
      ws: WebSocket,
      timer = 0,
      debounce = 0;
    const reload = () => refresh().catch(() => {});
    let generation = 0;
    const getPrices = () => {
      const n = ++generation;
      return api("market")
        .then((x) => {
          if (active && n === generation) quotes(x);
        })
        .catch(() => {
          if (active && n === generation)
            quotes((p) => ({ ...p, failed: true }));
        });
    };
    function connect() {
      ws = new WebSocket(location.origin.replace("http", "ws") + "/ws");
      ws.onopen = () => void getPrices();
      ws.onmessage = (e) => {
        if (e.data === "rates") {
          void getPrices();
          return;
        }
        clearTimeout(debounce);
        debounce = window.setTimeout(reload, 90);
      };
      ws.onclose = () => {
        if (active) timer = window.setTimeout(connect, 4000);
      };
    }
    const focus = () => {
      reload();
      void getPrices();
    };
    connect();
    void getPrices();
    const interval = setInterval(focus, 45000);
    window.addEventListener("focus", focus);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(debounce);
      clearInterval(interval);
      ws?.close();
      window.removeEventListener("focus", focus);
    };
  }, [u?.id, refresh]);
  useEffect(() => {
    if (!u?.settings.system) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => night(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [u?.settings.system]);
  const { still, stars } = useEffects();
  useEffect(() => {
    document.documentElement.classList.toggle("still", still);
    document.documentElement.classList.toggle("noStars", !stars);
  }, [still, stars]);
  const value: AppState = {
    ...market,
    u: u!,
    t,
    route,
    en,
    dark,
    toast,
    report,
    go,
    refresh,
    profile,
    theme: () =>
      u ? profile({ dark: !dark, system: false }).catch(report) : night(!dark),
    language: () =>
      u ? profile({ lang: en ? "ru" : "en" }).catch(report) : english(!en),
  };
  return (
    <Context.Provider value={value}>
      <MotionConfig
        reducedMotion={still ? "always" : "user"}
        transition={still ? { duration: 0 } : { duration: 0.23, ease: glide }}
      >
        {state === "loading" ? (
          <div className="fullscreen">
            <LoaderCircle className="spin" />
          </div>
        ) : state === "error" ? (
          <div className="fullscreen">
            <button className="primary" onClick={() => location.reload()}>
              {t("Нет связи · Повторить", "Offline · Retry")}
            </button>
          </div>
        ) : u ? (
          <Shell />
        ) : (
          <Welcome />
        )}
        <AnimatePresence>
          {message && (
            <motion.div
              role="status"
              className="toast"
              initial={{
                opacity: 0,
                y: innerWidth <= 800 ? -42 : 20,
                scale: 0.94,
              }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: innerWidth <= 800 ? -22 : 10,
                scale: 0.95,
              }}
            >
              {message}
              <button onClick={() => setMessage("")}>
                <X />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </Context.Provider>
  );
}
function Shell() {
  const { u, route, t, dark, go, theme } = useApp();
  const [path, arg] = route.split("/");
  const overlay = ["deposit", "transfer", "swap", "receive"].includes(path);
  const page = overlay ? (arg && arg in assets ? "coin" : "home") : path;
  const { still } = useEffects();
  const back = page === "coin" ? "coin/" + arg : "home";
  const showBar = ["home", "settings"].includes(page) && !arg;

  const nav = [
    ["home", t("Кошелёк", "Wallet"), Wallet],
    ["market", t("Рынок", "Market"), ChartNoAxesCombined],
    ["history", t("История", "History"), History],
    ...(!u.admin ? [["inbox", t("События", "Inbox"), Bell] as const] : []),
    ["settings", t("Настройки", "Settings"), Settings],
    ...(u.admin
      ? [["admin", t("Управление", "Admin"), ShieldCheck] as const]
      : []),
  ] as const;
  const headings: Record<string, string> = {
    appearance: t("Внешний вид", "Appearance"),
    transfer: t("Отправить", "Send"),
    deposit: t("Пополнить", "Top up"),
    receive: t("Получить", "Receive"),
    swap: t("Обменять", "Swap"),
    inbox: t("Уведомления", "Notifications"),
    coin: assets[arg],
    adjust: t("Изменить баланс", "Adjust balance"),
  };
  const selected =
    page === "appearance"
      ? "settings"
      : page === "coin"
        ? "market"
        : page === "adjust"
          ? "admin"
          : page;
  const destination = nav.findIndex(([k]) => k === selected);
  const last = useRef(destination);
  const direction =
    destination === last.current ? 0 : destination > last.current ? 1 : -1;
  useEffect(() => {
    last.current = destination;
  }, [destination]);
  const title =
    headings[page] || nav.find(([k]) => page === k)?.[1] || nav[0][1];
  return (
    <div className="shell">
      <aside inert={overlay}>
        <button onClick={() => go("home")}>
          <Brand />
        </button>
        <nav>
          {nav.map(([path, label, Icon]) => (
            <button
              key={path}
              className={
                (path === selected ? "selected " : "") +
                (path === "admin" ? "adminTab" : "")
              }
              onClick={() => go(path)}
            >
              {selected === path && (
                <motion.i
                  aria-hidden
                  className="currentTab"
                  layoutId="activeTab"
                  transition={
                    still
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 465, damping: 36 }
                  }
                />
              )}
              <Icon
                className={
                  path === "inbox" && u.notices.some((n) => !n.seen)
                    ? "unread"
                    : ""
                }
              />
              {label}
            </button>
          ))}
        </nav>
        <div className="bottom">
          <Demo />
          <button className="line" onClick={() => go("settings")}>
            <Avatar user={u} />
            <span className="grow">
              <strong>{u.name}</strong>
              <small>{u.address}</small>
            </span>
          </button>
        </div>
      </aside>
      <main
        className={"workspace " + (showBar ? "walletPage" : "")}
        inert={overlay}
      >
        {showBar && (
          <header className="quick">
            <button
              className="circle"
              aria-label={t("Уведомления", "Notifications")}
              onClick={() => go("inbox")}
            >
              <PanelsTopLeft />
              {u.notices.some((n) => !n.seen) && <i className="dot" />}
            </button>
            <button className="searchPill" onClick={() => go("market/search")}>
              <Search />
              {t("Искать монеты", "Search coins")}
            </button>
            <button
              aria-label={t("Мой профиль", "My profile")}
              onClick={() =>
                go(page === "settings" ? "settings/profile" : "settings")
              }
            >
              <Avatar user={u} />
            </button>
          </header>
        )}
        <header
          className={"bar " + (page === "appearance" ? "appearanceHeader" : "")}
        >
          <div className="line">
            <h2>{title}</h2>
            <span className="tag">DEMO</span>
          </div>
          <div className="line">
            <button
              className="circle"
              onClick={theme}
              title={t("Тема", "Theme")}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="circle"
              title={t("Уведомления", "Notifications")}
              onClick={() => go("inbox")}
            >
              <Bell />
              {u.notices.some((n) => !n.seen) && <i className="dot" />}
            </button>
            <button className="mobileAvatar" onClick={() => go("settings")}>
              <Avatar user={u} />
            </button>
          </div>
        </header>
        <motion.div
          initial={{ opacity: 0, x: direction * 26, y: direction ? 0 : 8 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ duration: still ? 0 : 0.32, ease: glide }}
          key={overlay ? back : route}
        >
          {page === "market" ? (
            <Market />
          ) : page === "coin" && Object.hasOwn(assets, arg) ? (
            <CoinPage s={arg} />
          ) : page === "history" ? (
            <HistoryPage />
          ) : page === "appearance" ? (
            <Appearance />
          ) : page === "settings" ? (
            <Preferences />
          ) : page === "admin" && u.admin ? (
            <Admin />
          ) : page === "inbox" ? (
            <Notices />
          ) : page === "adjust" && u.admin ? (
            <OrderPage kind={page} arg={arg} />
          ) : (
            <Home />
          )}
        </motion.div>
      </main>
      <AnimatePresence>
        {overlay && (
          <Sheet title={headings[path]} key={route} close={() => go(back)}>
            {path === "receive" ? (
              <Receive />
            ) : (
              <OrderPage kind={path} arg={arg} />
            )}
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}
function Notices() {
  const { u, t, en, go, refresh, report } = useApp();
  useEffect(() => {
    if (u.notices.some((n) => !n.seen))
      api("seen", {}).then(refresh).catch(report);
  }, [u.notices[0]?.id]);
  return (
    <div className="panel narrow">
      {!u.notices.length ? (
        <Empty>
          <Inbox />
          {t("Пока нет уведомлений", "No notifications yet")}
        </Empty>
      ) : (
        u.notices.map((n) => (
          <button className="row" key={n.id} onClick={() => go(n.route)}>
            <ArrowLeftRight />
            <span>
              {n.message}
              <small>{date(n.created, en)}</small>
            </span>
          </button>
        ))
      )}
    </div>
  );
}
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
createRoot(document.getElementById("root")!).render(<App />);
