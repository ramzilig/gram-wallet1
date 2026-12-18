import { useState, useEffect, ReactNode } from "react";
import { Bird, Celebrate, Dots, glide } from "./Motion";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Clipboard,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Minus,
  Search,
  Share2,
  Check,
  History,
  ArrowUpDown,
  ChevronRight,
  X,
  LoaderCircle,
} from "lucide-react";
import {
  money,
  api,
  Avatar,
  Address,
  CopyButton,
  fmt,
  Back,
  Empty,
  assets,
  symbols,
  Operation,
  useApp,
  Translate,
  useTask,
  Demo,
  date,
  Coin,
} from "./shared";
export const typeOf = (x: Operation, address: string) =>
  x.kind === "transfer"
    ? x.destination === address
      ? "received"
      : "sent"
    : x.kind;
const labels = (t: Translate): Record<string, string> => ({
  deposit: t("Демо-пополнение", "Demo top-up"),
  withdraw: t("Уменьшение баланса", "Deduction"),
  reset: t("Сброс актива", "Reset asset"),
  transfer: t("Демо-перевод", "Demo transfer"),
  sent: t("Отправлено", "Sent"),
  received: t("Получено", "Received"),
  swap: t("Демо-обмен", "Demo swap"),
  admin: t("Корректировка администратором", "Admin adjustment"),
});
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="detail">
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  );
}
export function HistoryList({
  items,
  hidden = false,
  all = false,
}: {
  items: Operation[];
  hidden?: boolean;
  all?: boolean;
}) {
  const { u, t, en } = useApp(),
    [opened, show] = useState<Operation | null>(null);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") show(null);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const names = labels(t);
  const title = (x: Operation) => names[all ? x.kind : typeOf(x, u.address)];
  return (
    <>
      {items.length ? (
        items.map((x) => {
          const inFlow = all
            ? !x.source
            : x.destination === u.address && x.source !== u.address;
          const Icon =
            x.kind === "swap"
              ? ArrowLeftRight
              : x.kind === "transfer"
                ? inFlow
                  ? ArrowDownLeft
                  : ArrowUpRight
                : inFlow
                  ? Plus
                  : Minus;
          return (
            <button
              className="row historyEntry"
              key={x.id}
              onClick={() => show(x)}
            >
              <span className={"activity " + (inFlow ? "positive" : "")}>
                <Icon />
              </span>
              <span className="grow">
                <strong>{title(x)}</strong>
                <small>{date(x.created, en)}</small>
              </span>
              <span className={"right " + (inFlow ? "pos" : "")}>
                <strong>
                  {hidden
                    ? "•••"
                    : (all && x.kind === "transfer" ? "" : inFlow ? "+" : "−") +
                      fmt(x.amount)}{" "}
                  {x.asset}
                </strong>
                {x.received && (
                  <small className="pos">
                    +{hidden ? "•••" : fmt(x.received)} {x.received_asset}
                  </small>
                )}
              </span>
              <ChevronRight className="muted wide" size={16} />
            </button>
          );
        })
      ) : (
        <Empty>
          <History />
          {t("Операций пока нет", "No activity yet")}
        </Empty>
      )}
      <AnimatePresence>
        {opened && (
          <motion.div
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => show(null)}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              className="panel modal stack"
              initial={{ y: "50%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "60%", opacity: 0 }}
              transition={{ duration: 0.32, ease: glide }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="between">
                <h3>{title(opened)}</h3>
                <button
                  className="circle"
                  autoFocus
                  title={t("Закрыть", "Close")}
                  onClick={() => show(null)}
                >
                  <X />
                </button>
              </div>
              <h2>
                {fmt(opened.amount)} {opened.asset}
              </h2>
              <Demo />
              <Detail label={t("Статус", "Status")}>
                <span className="pos">{t("Выполнено", "Completed")}</span>
              </Detail>
              <Detail label={t("Дата и время", "Date and time")}>
                {date(opened.created, en)}
              </Detail>
              <Detail label={t("Откуда", "From")}>
                {opened.source || "Gram Demo"}
              </Detail>
              <Detail label={t("Куда", "To")}>
                {opened.destination || "Gram Demo"}
              </Detail>
              {opened.received && (
                <>
                  <Detail label={t("Комиссия", "Fee")}>
                    {fmt(opened.fee)} {opened.received_asset}
                  </Detail>
                  <Detail label={t("Получено", "Received")}>
                    {fmt(opened.received)} {opened.received_asset}
                  </Detail>
                </>
              )}
              {opened.note && (
                <Detail label={t("Комментарий", "Comment")}>
                  {opened.note}
                </Detail>
              )}
              <small>
                ID · {opened.id}
                <CopyButton value={opened.id} />
              </small>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
export function HistoryPage({ items }: { items?: Operation[] }) {
  const { u, t } = useApp(),
    [q, find] = useState(""),
    [kind, set] = useState(""),
    [order, sort] = useState("new"),
    [limit, more] = useState(25);
  const names = labels(t);
  const list = (items || u.history).filter(
    (x) =>
      (!kind || (items ? x.kind : typeOf(x, u.address)) === kind) &&
      [
        x.asset,
        x.received_asset,
        x.source,
        x.destination,
        x.note,
        x.id,
        x.amount,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  if (order === "old") list.reverse();
  if (order === "amount") list.sort((a, b) => +b.amount - +a.amount);
  return (
    <div className="panel stack">
      <div className="search">
        <Search />
        <input
          placeholder={t(
            "Монета, адрес, комментарий или ID",
            "Coin, address, comment or ID",
          )}
          value={q}
          onChange={(e) => find(e.target.value)}
        />
      </div>
      <div className="filters">
        <select
          aria-label={t("Тип", "Type")}
          value={kind}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">{t("Все операции", "All activity")}</option>
          {Object.entries(names)
            .filter(([k]) =>
              items ? !["sent", "received"].includes(k) : k !== "transfer",
            )
            .map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
        </select>
        <select
          aria-label={t("Порядок", "Sort")}
          value={order}
          onChange={(e) => sort(e.target.value)}
        >
          <option value="new">{t("Сначала новые", "Newest")}</option>
          <option value="old">{t("Сначала старые", "Oldest")}</option>
          <option value="amount">{t("По количеству", "By amount")}</option>
        </select>
      </div>
      <div>
        <HistoryList items={list.slice(0, limit)} all={!!items} />
      </div>
      {list.length > limit && (
        <button className="soft" onClick={() => more(limit + 25)}>
          {t("Показать ещё", "Show more")}
        </button>
      )}
    </div>
  );
}
export function Receive() {
  const { t, u, report, toast } = useApp();
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: "Gram Demo", text: u.address });
      else {
        await navigator.clipboard.writeText("Gram Demo · " + u.address);
        toast(t("Текст для отправки скопирован", "Share text copied"));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") report(e);
    }
  }
  return (
    <div className="narrow stack">
      <div className="panel stack centered">
        <Demo />
        <h3>{t("Ваш внутренний адрес", "Your internal address")}</h3>
        <div className="qr">
          <QRCodeSVG
            value={u.address}
            size={205}
            level="M"
            marginSize={3}
            fgColor="#101d3b"
          />
        </div>
        <h3 className="qrText">{u.address}</h3>
        <p>
          {t(
            "UQ… — демонстрационный идентификатор в стиле TON. Он не является адресом блокчейна. Получить реальные монеты на него нельзя.",
            "UQ… is a TON-style demo identifier, not a blockchain address. It cannot receive real coins.",
          )}
        </p>
        <CopyButton
          value={u.address}
          label={t("Скопировать адрес", "Copy address")}
        />
        <button className="primary" onClick={share}>
          <Share2 />
          {t("Поделиться", "Share")}
        </button>
      </div>
      <div className="panel">
        <h3>{t("Поступления", "Incoming transfers")}</h3>
        <HistoryList
          items={u.history.filter(
            (x) => x.destination === u.address && x.kind === "transfer",
          )}
        />
      </div>
    </div>
  );
}
function Picker({
  value,
  set,
  label,
}: {
  value: string;
  set: (s: string) => void;
  label: string;
}) {
  return (
    <label>
      {label}
      <div className="picker">
        <Coin s={value} />
        <select
          aria-label={label}
          value={value}
          onChange={(e) => set(e.target.value)}
        >
          {symbols.map((s) => (
            <option key={s} value={s}>
              {assets[s]} · {s}
            </option>
          ))}
        </select>
      </div>
    </label>
  );
}
type Preview = {
  lines?: { asset: string; amount: string }[];
  id: string;
  kind: string;
  amount: string;
  asset: string;
  to: string;
  rate: string;
  gross: string;
  received: string;
  fee: string;
  until: number;
  name: string;
  destination: string;
  account: string;
  debit: boolean;
  note: string;
};
export function OrderPage({ kind, arg }: { kind: string; arg?: string }) {
  const { u, t, go, refresh, prices, failed, toast } = useApp(),
    { busy, run } = useTask();
  const [s, pick] = useState(arg && symbols.includes(arg) ? arg : "TON"),
    [to, target] = useState(s === "USDT" ? "TON" : "USDT"),
    [address, setAddress] = useState(""),
    [recipient, setRecipient] = useState<{
      name: string;
      avatar: string;
      address: string;
    } | null>(null),
    [amount, setAmount] = useState(""),
    [note, setNote] = useState(""),
    [mode, choose] = useState(kind === "adjust" ? "admin" : kind),
    [debit, subtract] = useState(false),
    [preview, review] = useState<Preview | null>(null),
    [done, finish] = useState<Operation | null>(null),
    [now, tick] = useState(Date.now());
  const [all, resetAll] = useState(false);
  const send = kind === "transfer",
    swap = kind === "swap",
    admin = kind === "adjust",
    reset = mode === "reset";
  const rate = prices[s]?.price / prices[to]?.price;
  const fresh =
    !failed &&
    [prices[s], prices[to]].every((x) => x && Date.now() - x.at < 180000);
  const back = admin ? "admin" : "home";
  useEffect(() => {
    if (!preview) return;
    const i = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(i);
  }, [preview]);
  const submit = () =>
    run(async () => {
      if (send && !recipient) {
        setRecipient(
          await api("lookup?address=" + encodeURIComponent(address)),
        );
        return;
      }
      if (!preview) {
        const p = await api("orders", {
          kind: mode,
          all: reset && all,
          account: arg,
          debit,
          asset: s,
          to,
          destination: recipient?.address,
          note,
          amount: amount.trim().replace(",", "."),
        });
        tick(Date.now());
        review(p);
        return;
      }
      const op = await api("confirm", { id: preview.id });
      finish(op);
      review(null);
      await refresh();
    });
  const typed = Number(amount.trim().replace(",", "."));
  const estimate =
    prices[s] && Number.isFinite(typed) && typed > 0
      ? typed * prices[s].price
      : 0;
  const left = preview
    ? Math.max(0, Math.ceil((preview.until - now) / 1000))
    : 0;
  if (done)
    return (
      <motion.div
        className="narrow panel centered stack successPanel"
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
      >
        {!admin && (
          <>
            <Celebrate />
            <Bird scene="done" />
          </>
        )}
        <motion.span
          className="success"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
        >
          <Check />
        </motion.span>
        <h2>{t("Готово", "Done")}</h2>
        <h3>
          {done.kind === "reset" && all
            ? t("Все активы обнулены", "All assets reset")
            : fmt(done.amount) + " " + done.asset}
          {done.received &&
            " → " + fmt(done.received) + " " + done.received_asset}
        </h3>
        <Demo />
        <small>
          ID · {done.id}
          <CopyButton value={done.id} />
        </small>
        <button className="primary" onClick={() => go(back)}>
          {admin
            ? t("К управлению", "Admin")
            : t("В кошелёк", "Back to wallet")}
        </button>
        <button
          className="plain"
          onClick={() => go(admin ? "admin" : "history")}
        >
          {t("История операций", "Activity")}
        </button>
      </motion.div>
    );
  return (
    <div
      className="panel narrow stack order"
      key={preview ? "review" : recipient ? "amount" : "start"}
    >
      <div className="between">
        {(admin || preview || recipient) && (
          <Back
            action={() => {
              if (busy) return;
              if (preview) review(null);
              else if (recipient) setRecipient(null);
              else go(back);
            }}
          />
        )}
        <Demo />
      </div>
      {preview ? (
        <>
          <h3>{t("Проверьте операцию", "Review transaction")}</h3>
          {preview.lines ? (
            preview.lines.map((line) => (
              <Detail label={line.asset} key={line.asset}>
                −{fmt(line.amount)}
              </Detail>
            ))
          ) : (
            <Detail label={labels(t)[preview.kind]}>
              {preview.debit ? "−" : "+"}
              {fmt(preview.amount)} {s}
            </Detail>
          )}
          {admin && <Detail label={t("Аккаунт", "Account")}>{arg}</Detail>}
          {send && (
            <>
              <Detail label={t("Получатель", "Recipient")}>
                {preview.name}
              </Detail>
              <Detail label={t("Адрес", "Address")}>
                {preview.destination}
              </Detail>
            </>
          )}
          {preview.note && (
            <Detail label={t("Комментарий", "Comment")}>{preview.note}</Detail>
          )}
          {swap && (
            <>
              <Detail label={t("Курс", "Rate")}>
                1 {s} = {preview.rate} {to}
              </Detail>
              <Detail label={t("До комиссии", "Gross")}>
                {fmt(preview.gross)} {to}
              </Detail>
              <Detail label={t("Демо-комиссия", "Demo fee") + " · 0.3%"}>
                {fmt(preview.fee)} {to}
              </Detail>
              <Detail label={t("К получению", "You get")}>
                {fmt(preview.received)} {to}
              </Detail>
            </>
          )}
          {left ? (
            <button className="primary" disabled={busy} onClick={submit}>
              {busy && <Dots />}
              {t("Подтвердить", "Confirm")} · {left}
              {t(" с", "s")}
            </button>
          ) : (
            <button className="soft" onClick={() => review(null)}>
              {t("Срок истёк · Пересчитать", "Expired · Recalculate")}
            </button>
          )}
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {kind === "deposit" && (
            <div className="segments">
              {["deposit", "withdraw", "reset"].map((k, i) => (
                <button
                  type="button"
                  key={k}
                  className={mode === k ? "active" : ""}
                  onClick={() => choose(k)}
                >
                  {mode === k && (
                    <motion.i
                      aria-hidden
                      className="tabHighlight"
                      layoutId="creditMode"
                    />
                  )}
                  {
                    [
                      t("Добавить", "Add"),
                      t("Уменьшить", "Deduct"),
                      t("Сбросить", "Reset"),
                    ][i]
                  }
                </button>
              ))}
            </div>
          )}
          {admin && (
            <>
              <strong>{arg}</strong>
              <div className="segments">
                <button
                  className={!debit ? "active" : ""}
                  type="button"
                  onClick={() => subtract(false)}
                >
                  {t("Добавить", "Add")}
                </button>
                <button
                  className={debit ? "active" : ""}
                  type="button"
                  onClick={() => subtract(true)}
                >
                  {t("Списать", "Deduct")}
                </button>
              </div>
            </>
          )}
          {send ? (
            <>
              {recipient ? (
                <div className="line toUser">
                  <Avatar user={recipient} />
                  <span>
                    <strong>{recipient.name}</strong>
                    <small>{recipient.address}</small>
                  </span>
                  <Check className="pos" />
                </div>
              ) : (
                <div className="recipientField">
                  <label>
                    {t("Адрес получателя", "Recipient address")}
                    <input
                      value={address}
                      disabled={busy}
                      autoComplete="off"
                      autoCapitalize="off"
                      maxLength={48}
                      spellCheck={false}
                      placeholder="UQxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      onChange={(e) => setAddress(e.target.value)}
                    />
                    <small className="muted">
                      {t(
                        "Только адрес UQ… другого Gram Demo. Это не адрес TON и не принимает реальные средства.",
                        "Only a UQ… address from another Gram Demo account. It is not a TON address and cannot receive real funds.",
                      )}
                    </small>
                  </label>
                  <button
                    type="button"
                    aria-label={t("Вставить адрес", "Paste address")}
                    onClick={async () => {
                      try {
                        const value = (await navigator.clipboard.readText())
                          .trim();
                        if (!/^(UQ[A-Za-z0-9_-]{46}|GD(-[A-Z0-9]{4}){3})$/.test(value)) {
                          toast(
                            t(
                              "Скопируйте внутренний демо-адрес UQ…",
                              "Copy an internal UQ… demo address",
                            ),
                          );
                          return;
                        }
                        setAddress(value);
                      } catch {
                        toast(
                          t(
                            "Вставьте адрес вручную",
                            "Paste the address manually",
                          ),
                        );
                      }
                    }}
                  >
                    <Clipboard />
                  </button>
                </div>
              )}
              <fieldset disabled={!recipient || busy} className="sendFields">
                <div className="between">
                  <label htmlFor="sendAmount">{t("Сумма", "Amount")}</label>
                  <button
                    type="button"
                    className="maxAmount"
                    onClick={() => setAmount(u.balances[s] || "0")}
                  >
                    {t("Максимум", "Maximum")}{" "}
                    <u>
                      {fmt(u.balances[s] || 0)} {s}
                    </u>
                  </button>
                </div>
                <div className="sendAmount">
                  <input
                    id="sendAmount"
                    aria-label={t("Сумма", "Amount")}
                    placeholder="0"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <div className="coinSelect">
                    <Coin s={s} />
                    <b>{s}</b>
                    <ArrowUpDown size={14} />
                    <select
                      aria-label={t("Актив", "Asset")}
                      value={s}
                      onChange={(e) => pick(e.target.value)}
                    >
                      {symbols.map((k) => (
                        <option key={k} value={k}>
                          {assets[k]} · {k}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <small>
                  {!recipient
                    ? t(
                        "Сначала проверьте адрес Gram Demo",
                        "Verify a Gram Demo address first",
                      )
                    : estimate && !failed && Date.now() - prices[s].at < 180000
                      ? "≈ " + money(estimate)
                      : t("Внутренний демо-перевод", "Internal demo transfer")}
                </small>
                <label>
                  {t("Комментарий", "Comment")}
                  <textarea
                    rows={1}
                    placeholder={t("При необходимости", "Optional")}
                    value={note}
                    maxLength={150}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
              </fieldset>
            </>
          ) : (
            <>
              {reset && (
                <button
                  type="button"
                  className="between switch"
                  role="switch"
                  aria-checked={all}
                  onClick={() => resetAll(!all)}
                >
                  {t("Сбросить весь портфель", "Reset entire portfolio")}
                  <i />
                </button>
              )}
              {!(reset && all) && (
                <Picker
                  label={swap ? t("Отдаёте", "From") : t("Актив", "Asset")}
                  value={s}
                  set={(v) => {
                    if (v === to) target(s);
                    pick(v);
                  }}
                />
              )}
              {!admin && !(reset && all) && (
                <div className="between">
                  <small>
                    {t("Доступно", "Available")} · {fmt(u.balances[s] || 0)} {s}
                  </small>
                  {(swap || mode === "withdraw") && (
                    <button
                      type="button"
                      className="plain"
                      onClick={() => setAmount(u.balances[s] || "0")}
                    >
                      {t("Макс.", "Max")}
                    </button>
                  )}
                </div>
              )}
              {reset ? (
                <div className="warning">
                  {all
                    ? t(
                        "Все остатки будут обнулены. История сохранится.",
                        "All balances will be reset. Activity will be kept.",
                      )
                    : t(
                        "Остаток выбранного актива будет обнулён. История сохранится.",
                        "This asset will be reset to zero. Activity will be kept.",
                      )}
                </div>
              ) : (
                <label>
                  {t("Сумма", "Amount")}
                  <input
                    inputMode="decimal"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
              )}
              {swap && (
                <>
                  <button
                    className="circle self"
                    type="button"
                    title={t("Поменять местами", "Reverse pair")}
                    onClick={() => {
                      pick(to);
                      target(s);
                    }}
                  >
                    <ArrowUpDown />
                  </button>
                  <Picker
                    value={to}
                    set={(v) => {
                      if (v === s) pick(to);
                      target(v);
                    }}
                    label={t("Получаете", "To")}
                  />
                  {fresh ? (
                    <small>
                      1 {s} ≈ {rate.toPrecision(7)} {to} ·{" "}
                      {t("Демо-комиссия", "Demo fee")} 0.3%
                    </small>
                  ) : (
                    <div className="warning">
                      {t(
                        "Обмен недоступен до обновления курсов",
                        "Swap unavailable until quotes refresh",
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
          <div className="confirmRow">
            {send && (
              <button
                type="button"
                className="soft"
                disabled={busy}
                onClick={() => {
                  setRecipient(null);
                  setAddress("");
                  setAmount("");
                  setNote("");
                }}
              >
                {t("Очистить", "Clear")}
              </button>
            )}
            <button
              className="primary"
              disabled={
                busy ||
                (swap && !fresh) ||
                (send && !recipient
                  ? !address.trim()
                  : !reset && !amount.trim())
              }
            >
              {busy && <Dots />}
              {send && !recipient
                ? t("Проверить адрес", "Check address")
                : t("Продолжить", "Continue")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
