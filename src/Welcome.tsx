import { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Fingerprint,
  Globe2,
  Sun,
  Moon,
  Copy,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";
import {
  useApp,
  api,
  useTask,
  Demo,
  Pin,
  passkey,
  Address,
  Brand,
} from "./shared";
import { Bird, Celebrate, Mark, Dots, glide, useEffects } from "./Motion";
function mix(words: string[]) {
  const a = [...words];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const wait = (n: number) => new Promise((resolve) => setTimeout(resolve, n));
export function Welcome() {
  const { t, en, language, theme, dark, refresh, go, toast } = useApp();
  const [step, set] = useState("start"),
    [name, setName] = useState(""),
    [address, setAddress] = useState(localStorage.gdAddress || ""),
    [words, setWords] = useState<{
      id: string;
      phrase: string[];
      indices: number[];
    }>({ id: "", phrase: [], indices: [] }),
    [answers, fill] = useState(["", "", ""]),
    [ticket, setTicket] = useState(""),
    [pin, code] = useState(""),
    [repeat, repeatCode] = useState(""),
    [phrase, write] = useState("");
  const { busy, run } = useTask(),
    keyOK = !!window.PublicKeyCredential && isSecureContext;
  const { still } = useEffects(),
    [dialog, open] = useState(""),
    [result, mark] = useState(""),
    [attempt, retry] = useState(0),
    [backwards, reverse] = useState(false),
    [scrolled, scroll] = useState(false);
  const choices = useMemo(
    () =>
      words.indices.map((n) =>
        mix([
          words.phrase[n],
          ...mix(words.phrase.filter((_, k) => k !== n)).slice(0, 3),
        ]),
      ),
    [words, attempt],
  );
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") open("");
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const next = (s: string, back = false) => {
    reverse(back);
    scroll(false);
    mark("");
    open("");
    if (s === "check") fill(["", "", ""]);
    if (s === "welcome" || s === "start")
      setWords({ id: "", indices: [], phrase: [] });
    set(s);
    window.scrollTo(0, 0);
  };

  const save = async () => {
    if (pin !== repeat) throw Error("MATCH");
    if (pin.length !== 6) throw Error("PIN");
    const u = await api("auth/" + (step === "pin" ? "register" : "recover"), {
      id: ticket,
      phrase,
      pin,
    });
    localStorage.gdAddress = u.address;
    setAddress(u.address);
    setWords({ id: "", phrase: [], indices: [] });
    fill(["", "", ""]);
    code("");
    repeatCode("");
    if (step === "recover") {
      go("home");
      await refresh();
    } else next("key");
  };
  const create = async () => {
    setWords(await api("auth/create", { name, lang: en ? "en" : "ru", dark }));
    fill(["", "", ""]);
    next("phrase");
  };
  const submit = async () => {
    if (step === "welcome") return create();
    if (step === "phrase") return next("check");
    if (step === "check") {
      if (!answers.every((v, i) => v === words.phrase[words.indices[i]])) {
        mark("wrong");
        await wait(still ? 0 : 680);
        fill(["", "", ""]);
        retry((n) => n + 1);
        mark("retry");
        return;
      }
      try {
        setTicket(
          (
            await api("auth/words", {
              id: words.id,
              answers: answers.join(" "),
            })
          ).id,
        );
        mark("correct");
        if (!still) await wait(850);
        next("pin");
      } catch (e) {
        next("welcome");
        throw e;
      }
      return;
    }
    if (step === "pin" || step === "recover") {
      try {
        await save();
      } catch (e) {
        if ((e as Error).message === "EXPIRED") next("welcome");
        throw e;
      }
      return;
    }
    if (step === "key") {
      await passkey(true);
      toast(t("Ключ добавлен", "Passkey added"));
      next("done");
      return;
    }
    if (step === "done") {
      go("home");
      await refresh();
      return;
    }
    if (step === "login") {
      await api("auth/login", { address, pin });
      await refresh();
    }
  };
  const titles: Record<string, string[]> = {
    welcome: [
      t("Добро пожаловать", "Welcome"),
      t(
        "Как к вам обращаться? Имя будет видно получателям переводов.",
        "What should we call you? Your name appears on transfers.",
      ),
    ],
    phrase: [
      t("12 резервных слов", "Recovery phrase"),
      t(
        "Запишите эти 12 слов по порядку и храните их в надёжном месте.",
        "Save these 12 words in order. They grant access only to your Gram Demo account.",
      ),
    ],
    check: [
      t("Давайте проверим!", "Check your words"),
      t(
        "Выберите слова в тех позициях, в которых вы их записали.",
        "Choose the words at the indicated positions.",
      ),
    ],
    pin: [
      t("Создайте PIN-код", "Create a PIN"),
      t(
        "Используйте отдельный код из шести цифр для Gram Demo.",
        "Use a unique six-digit code for Gram Demo.",
      ),
    ],
    key: [
      t("Быстрый вход", "Quick sign-in"),
      keyOK
        ? t(
            "Подключите ключ доступа. Устройство само проверит лицо, отпечаток или системный код.",
            "Add a passkey. Your device will verify your face, fingerprint or screen lock.",
          )
        : t(
            "Ключи доступа недоступны. Вы сможете использовать PIN.",
            "Passkeys unavailable. You can use your PIN.",
          ),
    ],
    done: [
      t("Всё готово!", "Your wallet is ready"),
      t(
        "Сохраните внутренний адрес для входа и получения демо-переводов.",
        "Keep this internal address to sign in and receive demo transfers.",
      ),
    ],
    login: [
      t("Вход в Gram Demo", "Sign in to Gram Demo"),
      t(
        "Используйте внутренний адрес и PIN-код.",
        "Use your internal address and PIN.",
      ),
    ],
    recover: [
      t("Восстановить доступ", "Restore access"),
      t(
        "Только 12 русских слов Gram Demo. Не вводите фразы реальных кошельков. Старые сеансы и ключи доступа будут удалены.",
        "Only the 12 Russian words from Gram Demo. Never enter real wallet phrases. Existing sessions and passkeys will be removed.",
      ),
    ],
  };
  const labels: Record<string, string> = {
    welcome: t("Создать демо-кошелёк", "Create demo wallet"),
    phrase: t("Давайте проверим", "I saved the words"),
    check: t("Продолжить", "Continue"),
    pin: t("Сохранить PIN", "Save PIN"),
    key: t("Подключить биометрию", "Set up biometrics"),
    done: t("Открыть кошелёк", "Open wallet"),
    login: t("Войти", "Sign in"),
    recover: t("Восстановить доступ", "Restore access"),
  };
  const back = () => {
    if (busy) return;
    code("");
    repeatCode("");
    write("");
    next(
      (
        {
          check: "phrase",
          phrase: "welcome",
          pin: "welcome",
          recover: "login",
        } as Record<string, string>
      )[step] || "start",
      true,
    );
  };
  const disabled =
    busy ||
    (step === "key" && !keyOK) ||
    (step === "welcome" && !name.trim()) ||
    (step === "check" && answers.some((v) => !v)) ||
    (["login", "pin", "recover"].includes(step) && pin.length !== 6) ||
    (["pin", "recover"].includes(step) && repeat.length !== 6) ||
    (step === "login" && !address) ||
    (step === "recover" && !phrase.trim());
  const tools = (
    <div className="line">
      <button className="lang" onClick={language}>
        <Globe2 />
        {en ? "EN" : "RU"}
      </button>
      <button className="circle" title={t("Тема", "Theme")} onClick={theme}>
        {dark ? <Sun /> : <Moon />}
      </button>
    </div>
  );
  const forward = backwards ? -1 : 1;
  const heading = titles[step]?.[0];
  return (
    <div className="intro">
      <header className="top" inert={!!dialog}>
        <Brand />
        {tools}
      </header>
      <main inert={!!dialog} className="onboard">
        <AnimatePresence initial={false} custom={forward} mode="sync">
          <motion.div
            key={step}
            className={"journey stage-" + step}
            custom={forward}
            variants={{
              away: (d: number) => ({
                x: still ? 0 : d > 0 ? "-24%" : "100%",
                opacity: 0,
                transition: { ease: glide, duration: still ? 0 : 0.32 },
              }),
            }}
            exit="away"
            initial={{
              x: still ? 0 : forward > 0 ? "100%" : "-24%",
              opacity: 0,
            }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ ease: glide, duration: still ? 0 : 0.37 }}
          >
            {step === "start" ? (
              <>
                <div className="introCopy">
                  <Mark />
                  <h1>Gram Demo</h1>
                  <p>
                    {t(
                      "Изучайте криптовалюты, обменивайте активы и отправляйте переводы без реальных денег.",
                      "Explore crypto, swap assets and send transfers without using real money.",
                    )}
                  </p>
                  <button className="plain more" onClick={() => open("about")}>
                    {t("Подробнее о Gram Demo", "About Gram Demo")}{" "}
                    <ChevronRight />
                  </button>
                </div>
                <div className="startControls">
                  <button className="primary" onClick={() => next("welcome")}>
                    {t("Создать кошелёк", "Create wallet")}
                  </button>
                  <button className="plain" onClick={() => next("login")}>
                    {t("У меня уже есть аккаунт", "I already have an account")}
                  </button>
                  <Demo />
                </div>
              </>
            ) : (
              <>
                {step === "done" && <Celebrate />}
                <div
                  className="stepScroll"
                  onScroll={(e) => scroll(e.currentTarget.scrollTop > 184)}
                >
                  <div className={"stepTop" + (scrolled ? " pinned" : "")}>
                    {!["key", "done"].includes(step) && (
                      <button disabled={busy} onClick={back}>
                        <ChevronLeft />
                        {t("Назад", "Back")}
                      </button>
                    )}
                    <strong aria-hidden={step !== "phrase"}>
                      {step === "phrase" || scrolled ? heading : ""}
                    </strong>
                  </div>
                  <div className="stepIntro">
                    <Bird
                      scene={step}
                      cover={["pin", "login"].includes(step) && !!pin}
                    />
                    {step !== "phrase" && <h2>{heading}</h2>}
                    <p>{titles[step][1]}</p>
                  </div>
                  <form
                    id={"signup-" + step}
                    className="enroll stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!disabled) void run(submit);
                    }}
                  >
                    {step === "welcome" && (
                      <label>
                        {t("Ваше имя", "Your name")}
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          maxLength={32}
                          placeholder={t("Например, Саша", "e.g. Sasha")}
                          autoComplete="nickname"
                        />
                      </label>
                    )}
                    {step === "phrase" && (
                      <>
                        <div className="caution">
                          {t(
                            "Никому не сообщайте слова. Они подходят только для Gram Demo.",
                            "Keep these words private. They cannot restore a real wallet.",
                          )}
                        </div>
                        <button
                          className="plain"
                          type="button"
                          onClick={() => open("copy")}
                        >
                          <Copy />
                          {t("Скопировать", "Copy")}
                        </button>
                        <div className="words">
                          {words.phrase.map((w, i) => (
                            <div key={w}>
                              <small>{i + 1}</small>
                              {w}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    {step === "check" && (
                      <>
                        <p>
                          {t("Номера слов", "Word numbers")}{" "}
                          <b>{words.indices.map((i) => i + 1).join(", ")}</b>
                        </p>
                        {result === "retry" && (
                          <p role="alert" className="neg">
                            {t(
                              "Слова не совпадают, попробуйте снова.",
                              "Words do not match. Try again.",
                            )}
                          </p>
                        )}
                        {choices.map((row, i) => (
                          <div
                            key={i + "-" + attempt}
                            role="group"
                            aria-label={
                              t("Слово ", "Word ") + (words.indices[i] + 1)
                            }
                            className={
                              "answers " +
                              (result === "correct"
                                ? "correct"
                                : result === "wrong"
                                  ? words.phrase[words.indices[i]] ===
                                    answers[i]
                                    ? "correct"
                                    : "wrong"
                                  : "")
                            }
                          >
                            <b>{words.indices[i] + 1}.</b>
                            <div>
                              {row.map((w) => (
                                <button
                                  type="button"
                                  key={w}
                                  aria-pressed={answers[i] === w}
                                  onClick={() => {
                                    if (!busy) {
                                      mark("");
                                      fill(
                                        answers.map((a, j) =>
                                          j === i ? w : a,
                                        ),
                                      );
                                    }
                                  }}
                                >
                                  {w}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                    {step === "login" && (
                      <label>
                        {t("Внутренний адрес", "Internal address")}
                        <input
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          autoCapitalize="off"
                          maxLength={48}
                          spellCheck={false}
                          placeholder="UQxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                        />
                      </label>
                    )}
                    {step === "recover" && (
                      <textarea
                        value={phrase}
                        onChange={(e) => write(e.target.value)}
                        placeholder={t("Слова Gram Demo", "Gram Demo words")}
                        rows={4}
                        autoComplete="off"
                      />
                    )}
                    {["login", "recover", "pin"].includes(step) && (
                      <Pin
                        value={pin}
                        set={code}
                        label={
                          step === "login" ? "PIN" : t("Новый PIN", "New PIN")
                        }
                      />
                    )}
                    {["recover", "pin"].includes(step) && (
                      <>
                        <Pin
                          value={repeat}
                          set={repeatCode}
                          label={t("Повторите PIN", "Repeat PIN")}
                        />
                        <div className="pinCheck">
                          <small className={pin.length === 6 ? "pos" : ""}>
                            <Check />
                            {t("Шесть цифр", "Six digits")}
                          </small>
                          <small
                            className={
                              repeat.length === 6
                                ? repeat === pin
                                  ? "pos"
                                  : "neg"
                                : ""
                            }
                          >
                            <Check />
                            {t("PIN-коды совпадают", "PIN codes match")}
                          </small>
                        </div>
                      </>
                    )}
                    {step === "done" && (
                      <div className="soft">
                        <Address address={address} />
                      </div>
                    )}
                    {step === "login" && (
                      <>
                        {keyOK && (
                          <button
                            type="button"
                            className="soft"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                await passkey(false);
                                await refresh();
                              })
                            }
                          >
                            <Fingerprint />
                            {t(
                              "Войти с ключом доступа",
                              "Sign in with passkey",
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          className="plain"
                          onClick={() => {
                            code("");
                            next("recover");
                          }}
                        >
                          {t("Забыли PIN или адрес?", "Forgot PIN or address?")}
                        </button>
                      </>
                    )}
                  </form>
                </div>
                <div className="continue">
                  {step === "login" && (
                    <button className="soft" disabled={busy} onClick={back}>
                      {t("Назад", "Back")}
                    </button>
                  )}
                  <button
                    disabled={disabled}
                    className="primary"
                    type="submit"
                    form={"signup-" + step}
                  >
                    {busy ? <Dots /> : labels[step]}
                  </button>
                  {step === "key" && (
                    <button
                      className="plain"
                      disabled={busy}
                      onClick={() => next("done")}
                    >
                      {t("Настроить позже", "Set up later")}
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      <AnimatePresence>
        {dialog && (
          <motion.div
            className="shade centeredShade"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) open("");
            }}
          >
            <motion.section
              role="dialog"
              aria-modal
              aria-labelledby="modalHeading"
              className="popup stack"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.94 }}
              transition={{ duration: 0.24, ease: glide }}
            >
              {dialog === "copy" ? (
                <>
                  <h3 id="modalHeading">
                    {t("Предупреждение безопасности", "Security warning")}
                  </h3>
                  <p>
                    {t(
                      "Безопаснее записать фразу на бумаге и хранить её в надёжном месте.",
                      "It is safer to write down the phrase and keep it somewhere safe.",
                    )}
                  </p>
                  <p className="neg">
                    {t(
                      "Другие приложения могут прочитать содержимое буфера обмена.",
                      "Other apps may read your clipboard.",
                    )}
                  </p>
                  <button
                    className="primary"
                    autoFocus
                    onClick={() => open("")}
                  >
                    {t("Вернуться к словам", "Back to words")}
                  </button>
                  <button
                    className="soft neg"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          words.phrase.join(" "),
                        );
                        open("");
                        toast(t("Скопировано", "Copied"));
                      } catch {
                        toast(
                          t(
                            "Нет доступа к буферу обмена",
                            "Clipboard unavailable",
                          ),
                        );
                      }
                    }}
                  >
                    {t("Всё равно скопировать", "Copy anyway")}
                  </button>
                </>
              ) : (
                <>
                  <h3 id="modalHeading">Gram Demo</h3>
                  <p>
                    {t(
                      "Самостоятельный учебный проект. Котировки поступают от CoinGecko. Адреса UQ… имитируют формат TON, но не являются адресами блокчейна. Переводы работают только между аккаунтами этого сервера.",
                      "An independent learning project. Prices come from CoinGecko. UQ… identifiers resemble TON format but are not blockchain addresses. Transfers work only between accounts on this server.",
                    )}
                  </p>
                  <p>
                    {t(
                      "Средства не имеют денежной ценности. Никогда не вводите данные настоящего кошелька.",
                      "Funds have no cash value. Never enter real wallet credentials.",
                    )}
                  </p>
                  {tools}
                  <button
                    className="primary"
                    autoFocus
                    onClick={() => open("")}
                  >
                    {t("Понятно", "Got it")}
                  </button>
                </>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
