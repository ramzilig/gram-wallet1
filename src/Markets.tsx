import { useState, useEffect, useId } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import { Bird, Shiny, useEffects, glide } from "./Motion";
import {
  Copy,
  History,
  QrCode,
  ChevronsUpDown,
  ChevronDown,
  ChartLine,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Search,
  Star,
  TriangleAlert,
  ChartSpline,
} from "lucide-react";
import {
  useApp,
  assets,
  symbols,
  Point,
  useLoad,
  Address,
  Empty,
  money,
  fmt,
  Coin,
  Back,
} from "./shared";
import { HistoryList } from "./Transfers";
function Percent({ x }: { x?: number }) {
  return (
    <span className={x == null ? "muted" : x < 0 ? "neg" : "pos"}>
      {x == null ? "—" : (x > 0 ? "+" : "") + x.toFixed(2) + "%"}
    </span>
  );
}
function Chart({ points, hero = false }: { points: Point[]; hero?: boolean }) {
  const id = useId(),
    { t, en } = useApp();
  if (points.length < 2)
    return (
      <Empty>
        <ChartSpline />
        {hero
          ? t(
              "График появится после первой оценки баланса",
              "Your chart will appear after the first valuation",
            )
          : t("Нет данных за период", "No data for this period")}
      </Empty>
    );
  const color = hero ? "#fff" : "#287aff";
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={points.map(([x, y]) => ({ x, y }))}
          margin={{ top: 10, bottom: 2, left: 3, right: 3 }}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            hide
            dataKey="x"
            type="number"
            domain={["dataMin", "dataMax"]}
          />
          <YAxis hide domain={["auto", "auto"]} width={0} />
          <Tooltip
            cursor={{ stroke: color, strokeDasharray: "3 4" }}
            content={({ active, payload }: any) =>
              active && payload?.length ? (
                <div className="tip">
                  <small>
                    {new Date(payload[0].payload.x).toLocaleString(
                      en ? "en-GB" : "ru-RU",
                      {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}
                  </small>
                  {money(payload[0].value, !hero)}
                </div>
              ) : null
            }
          />
          <Area
            dataKey="y"
            type="linear"
            dot={false}
            stroke={color}
            strokeWidth={2.4}
            fill={"url(#" + id + ")"}
            isAnimationActive={
              !document.documentElement.classList.contains("still")
            }
            animationDuration={450}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
function Spans({ value, set }: { value: string; set: (s: string) => void }) {
  const { en } = useApp();
  return (
    <div className="segments">
      {["1h", "24h", "7d", "30d", "1y"].map((s, i) => (
        <button
          className={value === s ? "active" : ""}
          key={s}
          onClick={() => set(s)}
        >
          {en ? s : ["1Ч", "24Ч", "7Д", "30Д", "1Г"][i]}
        </button>
      ))}
    </div>
  );
}
function Source({ s }: { s?: string }) {
  const { prices, failed, t } = useApp();
  const entries = s ? [prices[s]] : symbols.map((k) => prices[k]);
  const times = entries.filter(Boolean).map((x) => x.at);
  const stale = failed || entries.some((x) => !x || Date.now() - x.at > 180000);
  return (
    <div className={"source " + (stale ? "neg" : "")}>
      <a href="https://www.coingecko.com/" target="_blank" rel="noreferrer">
        CoinGecko
      </a>
      {times.length > 0 &&
        " · " +
          new Date(Math.max(...times)).toLocaleString(
            undefined,
            stale
              ? {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              : { hour: "2-digit", minute: "2-digit", second: "2-digit" },
          )}
      {stale && (
        <>
          <TriangleAlert size={15} />
          {times.length
            ? t("Данные могут быть устаревшими", "Quotes may be stale")
            : t("Курсы недоступны", "Quotes unavailable")}
        </>
      )}
    </div>
  );
}
function Spark({ values }: { values: number[] }) {
  return values?.length > 1 ? (
    <div className="spark">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={values.map((y) => ({ y }))}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Area
            isAnimationActive={false}
            type="linear"
            dataKey="y"
            stroke={values.at(-1)! >= values[0] ? "#15b487" : "#ef5571"}
            fill="none"
            strokeWidth={1.65}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  ) : null;
}
function Favourite({ s }: { s: string }) {
  const { profile, u, t, report } = useApp(),
    list: string[] = u.settings.favorites || [],
    on = list.includes(s);
  return (
    <button
      className={"star " + (on ? "on" : "")}
      aria-pressed={on}
      title={t("Избранное", "Favorites")}
      onClick={() =>
        profile({
          favorites: on ? list.filter((x) => x !== s) : [...list, s],
        }).catch(report)
      }
    >
      <Star fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Actions({ s = "" }: { s?: string }) {
  const { t, go } = useApp();
  return (
    <div className="actions">
      {(
        [
          ["deposit", Plus, t("Пополнить", "Top up")],
          ["transfer", ArrowUpRight, t("Отправить", "Send")],
          ["receive", ArrowDownLeft, t("Получить", "Receive")],
          ["swap", ArrowLeftRight, t("Обменять", "Swap")],
        ] as const
      ).map(([k, Icon, label]) => (
        <button key={k} onClick={() => go(k + (s ? "/" + s : ""))}>
          <span>
            <Icon />
          </span>
          {label}
        </button>
      ))}
    </div>
  );
}
function Count({ n }: { n: number }) {
  const [v, set] = useState(n);
  const { still } = useEffects();
  useEffect(() => {
    if (still || v === n) {
      set(n);
      return;
    }
    const start = performance.now();
    let id: number;
    function loop(now: number) {
      const f = Math.min(1, (now - start) / 420);
      set(v + (n - v) * (1 - (1 - f) ** 3));
      if (f < 1) id = requestAnimationFrame(loop);
    }
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [n, still]);
  return (
    <>
      <span>$</span>
      {money(v).slice(1).replace(/\.00$/, "")}
    </>
  );
}
export function Home() {
  const { u, t, go, prices, updated, profile, report, failed } = useApp();
  const [span, set] = useState("7d"),
    hidden = u.settings.hidden;
  const { value, loading } = useLoad<Point[]>(
    "portfolio?span=" + span,
    updated + u.history[0]?.id,
  );
  const owned = symbols.filter((s) => +u.balances[s] > 0);
  const total = owned.every((s) => prices[s])
    ? owned.reduce((v, s) => v + Number(u.balances[s]) * prices[s].price, 0)
    : null;
  const [menu, open] = useState(false),
    [performance, expand] = useState(false),
    [all, show] = useState(false);
  const { toast, route } = useApp();
  const { still } = useEffects();
  useEffect(() => {
    open(false);
  }, [route]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") open(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const valueText = hidden ? (
    "••••"
  ) : total === null ? (
    "—"
  ) : (
    <Count n={total} />
  );
  const stale =
    owned.length > 0 &&
    (failed ||
      owned.some((s) => !prices[s] || Date.now() - prices[s].at > 180000));
  const card = (
    <button
      className="nameTag"
      aria-expanded={menu}
      onClick={() => open(!menu)}
    >
      Gram Demo <QrCode />
    </button>
  );
  const hide = () => profile({ hidden: !hidden }).catch(report);
  return (
    <div className="stack dashboard">
      <div className="cardFrame">
        <Shiny>
          <div className="balance">
            <div className="line">
              {t("Общий баланс", "Total balance")} · USD
              <button
                onClick={hide}
                title={t("Видимость баланса", "Balance visibility")}
              >
                {hidden ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <h1 className={(total ?? 0) > 999999 ? "longTotal" : ""}>
              {valueText}
            </h1>
            <Address address={u.address} />
            {stale && (
              <div className="line stale">
                <TriangleAlert />
                {t("Нет свежей оценки в USD", "USD valuation is not current")}
              </div>
            )}
          </div>
          <div className="compactBalance">
            <button
              className={
                "amountButton " + ((total ?? 0) > 999999 ? "longTotal" : "")
              }
              title={t("Видимость баланса", "Balance visibility")}
              onClick={hide}
            >
              {valueText}
              <ChevronsUpDown />
            </button>
            {stale && (
              <small className="stale">
                <TriangleAlert size={14} />{" "}
                {t("Нет свежей оценки в USD", "USD valuation is not current")}
              </small>
            )}
            {card}
          </div>
          <div
            className={
              "performance" + (performance && !hidden ? " chartOpen" : "")
            }
          >
            {!hidden && (value ? <Chart points={value} hero /> : loading)}
            {!hidden && <Spans value={span} set={set} />}
          </div>
        </Shiny>
        <AnimatePresence>
          {menu && (
            <>
              <button
                className="outside"
                aria-label={t("Закрыть", "Close")}
                onClick={() => open(false)}
              />
              <motion.div
                className="cardMenu"
                initial={{ scale: 0.67, opacity: 0, y: -16 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, scale: 0.92 }}
                transition={{ duration: still ? 0 : 0.24, ease: glide }}
              >
                <button
                  onClick={async () => {
                    open(false);
                    try {
                      await navigator.clipboard.writeText(u.address);
                      toast(t("Адрес скопирован", "Address copied"));
                    } catch (e) {
                      report(e);
                    }
                  }}
                >
                  <span>
                    {t("Скопировать адрес", "Copy address")}
                    <small>{u.address}</small>
                  </span>
                  <Copy />
                </button>
                <button
                  onClick={() => {
                    open(false);
                    go("receive");
                  }}
                >
                  {t("Показать QR-код", "Show QR code")}
                  <QrCode />
                </button>
                <button
                  onClick={() => {
                    open(false);
                    if (hidden) hide();
                    expand(hidden || !performance);
                  }}
                >
                  {performance && !hidden
                    ? t("Скрыть график", "Hide chart")
                    : t("График портфеля", "Portfolio chart")}
                  <ChartLine />
                </button>
                <button onClick={() => go("history")}>
                  {t("История операций", "Activity")}
                  <History />
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
      <Actions />
      <div className="columns">
        <section className={"panel holdings" + (all ? " expanded" : "")}>
          <div className="between">
            <h3>{t("Активы", "Assets")}</h3>
            <button className="plain" onClick={() => go("market")}>
              {t("Весь рынок", "View market")}
            </button>
          </div>
          {symbols
            .filter((s, i) => i < 5 || owned.includes(s))
            .map((s) => {
              const p = prices[s],
                amount = Number(u.balances[s] || 0);
              return (
                <button
                  key={s}
                  className={
                    "row" + (s !== "TON" && !amount ? " zeroAsset" : "")
                  }
                  onClick={() => go("coin/" + s)}
                >
                  <Coin s={s} />
                  <span className="grow">
                    <strong>{assets[s]}</strong>
                    <small>
                      {money(p?.price, true)} <Percent x={p?.daily} />
                    </small>
                  </span>
                  <Spark values={p?.spark} />
                  <span className="right">
                    <strong>
                      {hidden ? "•••" : fmt(amount)} {s}
                    </strong>
                    <small>
                      {hidden ? "•••" : money(amount ? amount * p?.price : 0)}
                    </small>
                  </span>
                </button>
              );
            })}
          <button
            className="moreAssets"
            aria-expanded={all}
            onClick={() => show(!all)}
          >
            <span>{t("Активы", "Assets")}</span>
            <ChevronDown />
          </button>
          <Source />
        </section>
        <section className="panel activityPanel">
          <div className="between">
            <h3>{t("Последние операции", "Recent activity")}</h3>
            <button className="plain" onClick={() => go("history")}>
              {t("Все", "See all")}
            </button>
          </div>
          {u.history.length ? (
            <HistoryList items={u.history.slice(0, 5)} hidden={hidden} />
          ) : (
            <div className="empty feed">
              <Bird scene="empty" />
              {t("Операций пока нет", "No activity yet")}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
export function Market() {
  const { t, go, prices, u, route } = useApp(),
    [q, query] = useState(""),
    [fav, toggle] = useState(false);
  const list = symbols.filter(
    (s) =>
      (!fav || u.settings.favorites?.includes(s)) &&
      (assets[s] + " " + s + " " + (prices[s]?.source || ""))
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <section className="panel stack">
      <div className="line">
        <div className="search grow">
          <Search />
          <input
            autoFocus={route === "market/search"}
            value={q}
            onChange={(e) => query(e.target.value)}
            placeholder={t("Поиск монеты", "Search coins")}
          />
        </div>
        <button
          className={fav ? "primary" : "soft"}
          aria-pressed={fav}
          onClick={() => toggle(!fav)}
        >
          <Star />
          <span className="wide">{t("Избранное", "Favorites")}</span>
        </button>
      </div>
      <div>
        <div className="marketRow muted">
          <span>{t("Монета", "Asset")}</span>
          <span>USD</span>
          <span>{t("24 ч", "24h")}</span>
          <span>{t("7 д", "7d")}</span>
          <span className="wide">{t("За неделю", "Week")}</span>
        </div>
        {list.map((s) => {
          const p = prices[s];
          return (
            <div key={s} className="marketLine">
              <button className="marketRow" onClick={() => go("coin/" + s)}>
                <span className="line">
                  <Coin s={s} />
                  <span>
                    <strong>{s}</strong>
                    <small className="wide">{assets[s]}</small>
                  </span>
                </span>
                <strong>{money(p?.price, true)}</strong>
                <Percent x={p?.daily} />
                <Percent x={p?.weekly} />
                <Spark values={p?.spark} />
              </button>
              <Favourite s={s} />
            </div>
          );
        })}
        {!list.length && (
          <Empty>
            {fav
              ? t("Отметьте монеты звёздочкой", "Star coins to add favorites")
              : t("Ничего не найдено", "No matches")}
          </Empty>
        )}
      </div>
      <Source />
    </section>
  );
}
export function CoinPage({ s }: { s: string }) {
  const { prices, u, updated, t } = useApp(),
    p = prices[s],
    [span, set] = useState("24h");
  const { value, loading } = useLoad<{ points: Point[]; stale: boolean }>(
    "chart?asset=" + s + "&span=" + span,
    updated,
  );
  const series = value?.points.map((x) => x[1]) || [];
  return (
    <div className="narrow stack">
      <div className="panel stack">
        <div className="between">
          <Back to="market" />
          <span className="line">
            <Coin s={s} />
            <h3>{s}</h3>
          </span>
          <Favourite s={s} />
        </div>
        <div>
          <h2>{money(p?.price, true)}</h2>
          <p>
            {t("На балансе", "Balance")} · {fmt(u.balances[s] || 0)} {s}
          </p>
        </div>
        {value ? <Chart points={value.points} /> : loading}
        <Spans value={span} set={set} />
        {value?.stale && (
          <div className="warning">
            {t(
              "История недоступна или устарела",
              "History unavailable or stale",
            )}
          </div>
        )}
        <div className="stats">
          <div>
            {t("Минимум", "Low")}
            <strong>
              {series.length ? money(Math.min(...series), true) : "—"}
            </strong>
          </div>
          <div>
            {t("Максимум", "High")}
            <strong>
              {series.length ? money(Math.max(...series), true) : "—"}
            </strong>
          </div>
          <div>
            {t("За 24 часа", "24h")}
            <strong>
              <Percent x={p?.daily} />
            </strong>
          </div>
          <div>
            {t("За 7 дней", "7d")}
            <strong>
              <Percent x={p?.weekly} />
            </strong>
          </div>
          <div>
            {t("Капитализация", "Market cap")}
            <strong>{money(p?.cap)}</strong>
          </div>
          <div>
            {t("Объём за сутки", "24h volume")}
            <strong>{money(p?.volume)}</strong>
          </div>
        </div>
        {p && p.ticker !== s && (
          <small>
            {s} ·{" "}
            {t(
              "Внутреннее обозначение. У источника",
              "Internal symbol. Source",
            )}{" "}
            — {p.source} ({p.ticker})
          </small>
        )}
        <Source s={s} />
      </div>
      <Actions s={s} />
    </div>
  );
}
