import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  motion,
  useDragControls,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { X } from "lucide-react";
import { useApp } from "./shared";

// Keep motion preferences local, since a given device can have very different
// accessibility, battery or performance constraints from another.
export function readEffects() {
  return {
    motion: localStorage.gdMotion !== "off",
    tilt: localStorage.gdTilt !== "off",
    stars: localStorage.gdStars !== "off",
    color: Number(localStorage.gdColor) || 0,
  };
}
export function useEffects() {
  const [effects, update] = useState(readEffects);
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const [os, reduce] = useState(media.matches);
  useEffect(() => {
    function sync() {
      update(readEffects());
      reduce(media.matches);
    }
    media.addEventListener("change", sync);
    window.addEventListener("effects", sync);
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("effects", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return { ...effects, still: os || !effects.motion };
}
export function setEffect(key: string, value: string) {
  localStorage.setItem("gd" + key, value);
  window.dispatchEvent(new Event("effects"));
}
export const glide = [0.19, 0.82, 0.29, 1] as const;
export function Sparkles({ halo = false }: { halo?: boolean }) {
  return (
    <span aria-hidden className={"glitter " + (halo ? "halo" : "")}>
      {Array.from({ length: halo ? 24 : 29 }, (_, i) => {
        const a = i * 2.39996,
          r = 36 + ((i * 7) % 14);
        return (
          <i
            key={i}
            style={{
              top: (halo ? 50 + Math.cos(a) * r : 4 + ((i * 29) % 92)) + "%",
              left: (halo ? 50 + Math.sin(a) * r : 3 + ((i * 43) % 95)) + "%",
              width: (halo ? 5 + (i % 8) : 2 + (i % 6)) + "px",
              animationDelay: -i * 0.613 + "s",
              animationDuration: 2.1 + (i % 5) * 0.49 + "s",
            }}
          />
        );
      })}
    </span>
  );
}
export function Mark() {
  return (
    <div className="launchIcon" aria-hidden>
      <Sparkles halo />
      <svg viewBox="0 0 128 128">
        <defs>
          <linearGradient id="ocean" x2=".8" y2="1">
            <stop stopColor="#42baff" />
            <stop offset="1" stopColor="#1889ec" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="35" fill="url(#ocean)" />
        <g className="facet" fill="white">
          <path d="M22 51L39 31H89L106 51Z" />
          <path d="M22 57H61V101Z" fill="#c4edff" />
          <path d="M67 57H106L67 101Z" />
        </g>
        <path
          className="flash"
          d="M82 22 Q83 39 100 40 Q83 42 82 58 Q80 42 64 40 Q80 39 82 22"
          fill="#2096ee"
        />
      </svg>
    </div>
  );
}
export function Dots() {
  return (
    <span role="progressbar" className="waiting">
      <i />
      <i />
      <i />
    </span>
  );
}

// Each joint has a separate local pivot. Props follow the wing or the head.
export function Bird({
  scene,
  cover = false,
}: {
  scene: string;
  cover?: boolean;
}) {
  const read = ["phrase", "check", "recover"].includes(scene),
    key = ["key", "login", "pin"].includes(scene),
    cheer = scene === "done",
    sleepy = scene === "empty";
  return (
    <svg
      viewBox="0 0 192 172"
      className={
        "bird " + (sleepy ? "sleepy" : scene) + (cover ? " covered" : "")
      }
      aria-hidden
    >
      <g
        stroke="#642e18"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#ffe17b"
        className="birdBody"
      >
        <path d="M60 148Q61 121 78 112L76 59L121 55Q118 99 129 111Q142 123 143 149Q108 163 60 148Z" />
        <path
          d="M81 153Q89 113 108 119Q127 123 128 153Q106 158 81 153"
          fill="#fff5c3"
          stroke="none"
        />
        <path
          d="M78 111Q62 111 53 130L47 139Q50 147 61 141Q59 145 64 145Q73 144 81 133"
          className="wingBack"
        />
        {(key || cheer) && (
          <g className="guard" transform="rotate(10 125 86)">
            <path
              d="M103 35Q126 24 152 33L174 43L167 91Q161 114 142 122Q116 111 111 91Z"
              fill="#546484"
              stroke="#212641"
            />
            <path
              d="M112 40Q130 30 149 40L165 47L159 88Q155 104 142 114Q124 104 121 88Z"
              stroke="#a9b5d5"
              fill="#7586a8"
            />
            <path
              d="M147 39L157 44L125 91L121 78Z"
              stroke="none"
              fill="#98a9c7"
            />
          </g>
        )}
        <g className="birdHead">
          <path d="M78 97L75 66Q66 67 62 60Q59 53 61 39Q62 27 81 23Q103 17 116 25Q130 24 133 37Q129 33 125 33Q134 42 132 51L125 47Q121 60 123 97" />
          <path d="M68 41Q68 30 88 29" stroke="#fff4b7" strokeWidth="6" />
          <path
            d="M80 44Q73 40 67 46M91 43Q101 38 107 42"
            strokeWidth="3"
            fill="none"
            className="brows"
          />
          <g className="eyes" fill="#fff">
            <ellipse cx="76" cy="58" rx="9" ry="11" />
            <ellipse cx="96" cy="57" rx="11" ry="12" />
            <g className="look" fill="#352437" stroke="none">
              <ellipse cx="73" cy="60" rx="4" ry="6" />
              <ellipse cx="92" cy="59" rx="4.8" ry="6.8" />
              <circle cx="74" cy="58" r="1.5" fill="#fff" />
              <circle cx="93" cy="56" r="1.8" fill="#fff" />
            </g>
          </g>
          <g fill="none" className="lids" strokeWidth="3">
            <path d="M67 58Q76 51 84 58M87 58Q97 48 106 57" />
          </g>
          <ellipse
            cx="110"
            cy="73"
            rx="8"
            ry="4"
            stroke="none"
            fill="#ffa160"
          />
          <g className="beak">
            <path d="M53 76Q81 100 95 76Z" fill="#bb5035" className="jaw" />
            <path
              d="M88 66Q82 62 74 66Q58 72 41 70C34 70 32 77 43 79Q65 84 91 77Q94 77 96 79Q101 71 88 66Z"
              fill="#ff9d22"
            />
            <path d="M73 71L77 70" strokeWidth="2" />
          </g>
          {read && (
            <g
              className="specs"
              stroke="#222839"
              strokeWidth="4"
              fill="#6fb7ff32"
            >
              <rect x="60" y="46" width="23" height="21" rx="6" />
              <rect x="86" y="44" width="27" height="22" rx="6" />
              <path d="M83 51H86M114 51L125 49" />
              <path
                stroke="#fff"
                strokeWidth="2"
                d="M64 54L68 50M91 53L96 48M96 53L99 50"
              />
            </g>
          )}
        </g>
        {read ? (
          <g className="paper">
            <path
              d="M27 89H58L73 126H43L29 98L18 98Q19 89 27 89Z"
              fill="#fffefc"
            />
            <path
              d="M27 89Q33 83 39 94L52 125H72"
              stroke="#adb9cd"
              fill="none"
            />
            <path
              d="M42 96H55M45 102H61M48 108H60M51 114H65"
              stroke="#788397"
              strokeWidth="1.6"
            />
            <path d="M77 130Q60 139 51 120Q43 109 40 115Q32 109 31 117Q42 150 62 148Q76 148 82 136" />
          </g>
        ) : (
          !sleepy && (
            <g className="prop">
              <g transform="rotate(-13 55 113)" stroke="#173c77">
                <rect
                  x="28"
                  y="93"
                  width="54"
                  height="37"
                  rx="6"
                  fill="#096acc"
                />
                <rect
                  x="33"
                  y="96"
                  width="45"
                  height="24"
                  rx="3"
                  fill="white"
                />
                <rect
                  x="26"
                  y="100"
                  width="58"
                  height="36"
                  rx="6"
                  fill="#32abff"
                />
                <path
                  d="M39 111L44 106H56L61 111L50 124Z"
                  fill="white"
                  stroke="none"
                />
                <rect
                  x="66"
                  y="112"
                  width="19"
                  height="12"
                  rx="5"
                  fill="#1471d7"
                />
                <circle cx="73" cy="118" r="2" fill="#fff" stroke="none" />
              </g>
              <path d="M83 121Q61 139 51 130Q46 127 43 131Q39 137 50 142Q68 152 85 136" />
            </g>
          )
        )}
        <g className="frontWing">
          {scene === "welcome" ? (
            <path d="M127 114Q151 111 155 85Q151 75 157 74L161 78Q166 60 172 72Q186 109 138 133" />
          ) : cheer || key ? (
            <path d="M129 111Q113 117 100 93Q95 84 91 91Q78 91 89 107Q109 142 132 131" />
          ) : (
            <path d="M125 110Q141 110 154 123L137 141Q130 151 126 146L127 141Q114 147 121 136L132 125L123 123" />
          )}
        </g>
      </g>
    </svg>
  );
}
export function Celebrate() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { still } = useEffects();
  useEffect(() => {
    if (still) return;
    const c = ref.current!,
      ctx = c.getContext("2d")!,
      w = c.clientWidth,
      h = c.clientHeight,
      scale = Math.min(devicePixelRatio, 2);
    c.width = w * scale;
    c.height = h * scale;
    ctx.scale(scale, scale);
    const particles = Array.from({ length: 136 }, (_, i) => ({
      dir: i % 2 ? 1 : -1,
      start: (i % 4 < 2 ? 0 : 0.26) + Math.random() * 0.14,
      speed: (0.15 + Math.random() * 0.6) * w,
      up: (0.76 + Math.random() * 0.65) * h,
      spin: Math.random() * 14 + 6,
      size: 4 + Math.random() * 6,
      round: i % 3 === 0,
      color: ["#65eaff", "#f3487e", "#ffd534", "#b57afa", "#40e693"][i % 5],
    }));
    const start = performance.now();
    let frame = 0;
    function paint(now: number) {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        const t = elapsed - p.start;
        if (t < 0) continue;
        const x =
          (p.dir === 1 ? 0 : w) +
          p.dir * p.speed * (1 - Math.exp(-1.7 * t)) +
          9 * Math.sin(t * p.spin);
        const y = 0.63 * h - p.up * t + 0.62 * h * t * t;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.spin * t);
        ctx.scale(1, Math.cos(p.spin * 0.6 * t));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(
          -p.size * 0.6,
          -p.size,
          p.size * 1.2,
          p.size * 1.75,
          p.round ? p.size : 1,
        );
        ctx.fill();
        ctx.restore();
      }
      if (elapsed < 3.4) frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [still]);
  return <canvas aria-hidden className="confetti" ref={ref} />;
}
export function Shiny({
  children,
  className = "",
  color,
}: {
  children: ReactNode;
  className?: string;
  color?: number;
}) {
  const fx = useEffects(),
    x = useMotionValue(0),
    y = useMotionValue(0);
  const spring = { stiffness: 235, damping: 23, mass: 0.78 };
  const rx = useSpring(y, spring),
    ry = useSpring(x, spring);
  const glowX = useTransform(ry, [-1, 0, 1], ["-36%", "0%", "36%"]),
    glowY = useTransform(rx, [-1, 0, 1], ["35%", "0%", "-35%"]);
  const enabled = fx.tilt && !fx.still;
  const tiltX = useTransform(rx, (n) => n * 7),
    tiltY = useTransform(ry, (n) => n * 9);
  const flat = () => {
    x.set(0);
    y.set(0);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (enabled) {
      const r = e.currentTarget.getBoundingClientRect();
      x.set((2 * (e.clientX - r.left)) / r.width - 1);
      y.set(1 - (2 * (e.clientY - r.top)) / r.height);
    }
  };
  return (
    <motion.div
      className={"overview ocean color" + (color ?? fx.color) + " " + className}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={flat}
      onPointerCancel={flat}
      onPointerUp={(e) => {
        if (e.pointerType !== "mouse") flat();
      }}
      style={{
        transformPerspective: 850,
        rotateX: enabled ? tiltX : 0,
        rotateY: enabled ? tiltY : 0,
      }}
    >
      <motion.div
        aria-hidden
        className="glow"
        style={{ x: enabled ? glowX : 0, y: enabled ? glowY : 0 }}
      />
      {fx.stars && <Sparkles />}
      {children}
    </motion.div>
  );
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const controls = useDragControls(),
    { t } = useApp(),
    { still } = useEffects();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement;
    const prior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus({ preventScroll: true });
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !ref.current?.querySelector(".overlay"))
        close();
    }
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = prior;
      window.removeEventListener("keydown", escape);
      before?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <motion.div
      className="shade"
      initial={{ backgroundColor: "rgba(0,0,0,0)" }}
      animate={{ backgroundColor: "rgba(0,0,0,.68)" }}
      exit={{ backgroundColor: "rgba(0,0,0,0)" }}
      transition={{ duration: still ? 0 : 0.24 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal
        aria-label={title}
        className="sheet"
        ref={ref}
        tabIndex={-1}
        initial={{ y: "103%" }}
        animate={{ y: 0 }}
        exit={{
          y: "103%",
          transition: {
            duration: still ? 0 : 0.26,
            ease: [0.45, 0, 0.82, 0.45],
          },
        }}
        transition={{ duration: still ? 0 : 0.52, ease: [0.16, 0.78, 0.28, 1] }}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          if (
            info.offset.y > 92 ||
            (info.velocity.y > 640 && info.offset.y > 12)
          )
            close();
        }}
      >
        <div className="handle" onPointerDown={(e) => controls.start(e)}>
          <div />
          <h3>{title}</h3>
          <button
            className="circle"
            aria-label={t("Закрыть", "Close")}
            onClick={close}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <X />
          </button>
        </div>
        <div className="sheetContent">{children}</div>
      </motion.div>
    </motion.div>
  );
}
