"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import "./motion.css";

export const prefersReduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** One damped spring. `step` returns true while it is still moving. */
class Spring {
  value: number;
  velocity = 0;
  target: number;
  constructor(value = 0, private stiffness = 170, private damping = 18) {
    this.value = value;
    this.target = value;
  }
  step(dt: number): boolean {
    const f = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
    this.velocity += f * dt;
    this.value += this.velocity * dt;
    if (Math.abs(this.velocity) < 0.01 && Math.abs(this.value - this.target) < 0.01) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}

/** Runs a frame loop only while something moves. */
function useLoop(tick: (dt: number) => boolean) {
  const raf = useRef(0);
  const last = useRef(0);
  const fn = useRef(tick);
  useEffect(() => {
    fn.current = tick;
  });
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    },
    []
  );
  return useCallback(() => {
    if (raf.current) return;
    last.current = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.032, (now - last.current) / 1000);
      last.current = now;
      raf.current = fn.current(dt) ? requestAnimationFrame(frame) : 0;
    };
    raf.current = requestAnimationFrame(frame);
  }, []);
}

/* 1. The knob stretches as it slides, then lands round. */
export function SquashToggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const knob = useRef<HTMLElement>(null);
  const prev = useRef(checked);

  useIsoLayoutEffect(() => {
    if (prev.current === checked) return;
    prev.current = checked;
    const el = knob.current;
    if (!el || prefersReduced()) return;
    const x = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
    const from = el.getAnimations().length ? x : checked ? 0 : 22;
    const to = checked ? 22 : 0;
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [
        { transform: `translateX(${from}px) scale(1,1)`, easing: "cubic-bezier(0.23,1,0.32,1)" },
        { transform: `translateX(${from + (to - from) * 0.55}px) scale(1.42,0.78)`, offset: 0.34 },
        { transform: `translateX(${to}px) scale(0.86,1.12)`, offset: 0.62 },
        { transform: `translateX(${to}px) scale(1.05,0.96)`, offset: 0.82 },
        { transform: `translateX(${to}px) scale(1,1)` },
      ],
      { duration: 420, easing: "ease-out" }
    );
  }, [checked]);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="mk-toggle"
      onClick={() => onChange(!checked)}
    >
      <i ref={knob} />
    </button>
  );
}

/* 2. Hold to confirm. Letting go early drains the fill back. */
export function HoldToConfirm({
  onConfirm,
  children,
  holdingLabel = "Keep holding",
  className = "",
  holdMs = 1100,
  disabled,
  ...rest
}: {
  onConfirm: () => void;
  holdingLabel?: ReactNode;
  holdMs?: number;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hint, setHint] = useState(false);

  const stop = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      setHint(true);
      setTimeout(() => setHint(false), 1400);
    }
    setHolding(false);
  }, []);
  const start = () => {
    if (disabled || timer.current) return;
    setHint(false);
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, holdMs);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  return (
    <button
      {...rest}
      type="button"
      disabled={disabled}
      data-holding={holding}
      title={rest.title ?? "Press and hold"}
      className={`mk-hold ${className}`}
      style={{ "--hold": `${holdMs}ms`, ...rest.style } as CSSProperties}
      onPointerDown={(e) => e.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={stop}
      onBlur={stop}
    >
      {hint ? "Hold to confirm" : children}
      <span className="mk-hold-fill" aria-hidden="true">
        {holdingLabel}
      </span>
    </button>
  );
}

/* 3. The button leans toward the cursor and anything marked .mag-label leans further. */
export function Magnetic({
  children,
  strength = 0.28,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const x = useRef(new Spring(0, 190, 15));
  const y = useRef(new Spring(0, 190, 15));
  const run = useLoop((dt) => {
    const a = x.current.step(dt);
    const b = y.current.step(dt);
    const el = ref.current;
    if (el) {
      el.style.transform = `translate(${x.current.value}px, ${y.current.value}px)`;
      const label = el.querySelector<HTMLElement>(".mag-label");
      if (label) {
        label.style.transform = `translate(${x.current.value * 0.55}px, ${y.current.value * 0.55}px)`;
      }
    }
    return a || b;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced() || !window.matchMedia("(pointer: fine)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - x.current.value;
      const cy = r.top + r.height / 2 - y.current.value;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const near = Math.abs(dx) < r.width / 2 + 34 && Math.abs(dy) < r.height / 2 + 34;
      const tx = near ? Math.max(-20, Math.min(20, dx * strength)) : 0;
      const ty = near ? Math.max(-14, Math.min(14, dy * strength)) : 0;
      if (tx !== x.current.target || ty !== y.current.target) {
        x.current.target = tx;
        y.current.target = ty;
        run();
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [run, strength]);

  return (
    <span ref={ref} className={`mk-mag ${className}`}>
      {children}
    </span>
  );
}

/* 4. The pill's front edge goes first and the back edge catches up. */
export interface PillItem<T extends string> {
  id: T;
  label: ReactNode;
}

export function TabPills<T extends string>({
  items,
  active,
  onChange,
  axis = "x",
  label,
  className = "",
  tabClassName = "px-4 py-2 text-sm font-semibold",
}: {
  items: PillItem<T>[];
  active: T;
  onChange: (id: T) => void;
  axis?: "x" | "y";
  label: string;
  className?: string;
  tabClassName?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<{ l: number; t: number } | null>(null);

  const place = useCallback(() => {
    const el = root.current;
    const tab = el?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!el || !tab || !tab.offsetWidth) return;
    const l = tab.offsetLeft;
    const t = tab.offsetTop;
    const r = el.clientWidth - l - tab.offsetWidth;
    const b = el.clientHeight - t - tab.offsetHeight;
    const set = (k: string, v: string) => el.style.setProperty(k, v);
    const p = last.current;
    if (p) {
      const fast = "190ms";
      const slow = "460ms";
      set("--dl", l < p.l ? fast : slow);
      set("--dr", l < p.l ? slow : fast);
      set("--dt", t < p.t ? fast : slow);
      set("--db", t < p.t ? slow : fast);
    }
    set("--pl", `${l}px`);
    set("--pr", `${r}px`);
    set("--pt", `${t}px`);
    set("--pb", `${b}px`);
    last.current = { l, t };
    // Keep the chosen pill in sight when the row scrolls sideways
    const rail = el.parentElement;
    if (p && rail && rail.scrollWidth > rail.clientWidth && p.l !== l) {
      rail.scrollTo({
        left: l - (rail.clientWidth - tab.offsetWidth) / 2,
        behavior: prefersReduced() ? "auto" : "smooth",
      });
    }
    if (!p) requestAnimationFrame(() => el.setAttribute("data-ready", "true"));
  }, []);

  useIsoLayoutEffect(place, [active, items, place]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [place]);

  function onKeyDown(e: React.KeyboardEvent) {
    const fwd = axis === "x" ? "ArrowRight" : "ArrowDown";
    const back = axis === "x" ? "ArrowLeft" : "ArrowUp";
    if (e.key !== fwd && e.key !== back) return;
    e.preventDefault();
    const i = items.findIndex((it) => it.id === active);
    const next = items[(i + (e.key === fwd ? 1 : -1) + items.length) % items.length];
    onChange(next.id);
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
    );
  }

  return (
    <div
      ref={root}
      role="tablist"
      aria-label={label}
      aria-orientation={axis === "y" ? "vertical" : "horizontal"}
      data-axis={axis}
      className={`mk-tabs ${className}`}
      onKeyDown={onKeyDown}
    >
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={it.id === active}
          tabIndex={it.id === active ? 0 : -1}
          onClick={() => onChange(it.id)}
          className={`mk-tab ${tabClassName}`}
        >
          {it.label}
        </button>
      ))}
      <div className="mk-tabs-over" aria-hidden="true">
        {items.map((it) => (
          <span key={it.id} className={`mk-tab ${tabClassName}`}>
            {it.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* 5. The shimmer itself uncovers the content. */
export function SkeletonHandoff({
  ready,
  children,
  className = "",
  style,
}: {
  ready: boolean;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const [done, setDone] = useState(false);
  return (
    <div
      className={`mk-skel ${className}`}
      style={style}
      data-state={done ? "done" : ready ? "hand" : "wait"}
      onAnimationEnd={(e) => e.animationName === "mk-sweep" && setDone(true)}
    >
      <div className="mk-skel-body h-full w-full">{children}</div>
      <div className="mk-skel-ghost" aria-hidden="true" />
    </div>
  );
}

export function SkeletonImage({
  src,
  alt,
  className = "",
  imgClassName = "",
  style,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
}) {
  const [ready, setReady] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (img.current?.complete) setReady(true);
  }, [src]);
  return (
    <SkeletonHandoff ready={ready} className={className} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={img}
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    </SkeletonHandoff>
  );
}

/* 6. The button becomes the bar, then turns back with a tick. */
export function ProgressButton({
  busy,
  failed = false,
  children,
  className = "",
  disabled,
  ...rest
}: { busy: boolean; failed?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const [phase, setPhase] = useState<"idle" | "run" | "full" | "tick">("idle");
  const was = useRef(false);
  const began = useRef(0);
  const failedRef = useRef(failed);
  useEffect(() => {
    failedRef.current = failed;
  });

  useEffect(() => {
    if (busy && !was.current) {
      was.current = true;
      began.current = Date.now();
      setPhase("run");
      return;
    }
    if (busy || !was.current) return;
    was.current = false;
    // Give the bar long enough to be seen, then finish it
    const wait = Math.max(0, 520 - (Date.now() - began.current));
    const timers = [
      setTimeout(() => setPhase(failedRef.current ? "idle" : "full"), wait),
      setTimeout(() => !failedRef.current && setPhase("tick"), wait + 300),
      setTimeout(() => setPhase("idle"), wait + 1500),
    ];
    return () => timers.forEach(clearTimeout);
  }, [busy]);

  return (
    <button
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy}
      data-phase={phase}
      className={`mk-prog ${className}`}
    >
      <span className="mk-prog-label">{children}</span>
      <span className="mk-prog-bar" aria-hidden="true" />
      <span className="mk-prog-tick" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 11.5l4.2 4.2L17.5 7" />
        </svg>
      </span>
    </button>
  );
}

/* 7. The menu grows out of the button that opened it. */
export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect?: () => void;
  href?: string;
}

export function OriginMenu({
  trigger,
  triggerLabel,
  triggerClassName = "",
  triggerStyle,
  items,
  align = "end",
}: {
  trigger: ReactNode;
  triggerLabel: string;
  triggerClassName?: string;
  triggerStyle?: CSSProperties;
  items: MenuItem[];
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [up, setUp] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = useCallback((refocus = true) => {
    setClosing(true);
    if (refocus) btn.current?.focus();
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 120);
  }, []);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open, close]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    }
    if (e.key === "Tab") close(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const all = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
      const i = all.indexOf(document.activeElement as HTMLElement);
      all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    }
  }

  return (
    <div ref={wrap} className="relative inline-flex" onKeyDown={onKeyDown}>
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={triggerLabel}
        className={`mk-press ${triggerClassName}`}
        style={triggerStyle}
        onClick={() => {
          if (open) return close(false);
          const r = btn.current!.getBoundingClientRect();
          setUp(window.innerHeight - r.bottom < items.length * 46 + 30 && r.top > 260);
          setOpen(true);
        }}
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          data-closing={closing}
          className="mk-menu"
          style={{
            [align === "end" ? "right" : "left"]: 0,
            [up ? "bottom" : "top"]: "calc(100% + 8px)",
            transformOrigin: `${up ? "bottom" : "top"} ${align === "end" ? "calc(100% - 20px)" : "20px"}`,
          }}
        >
          {items.map((it) =>
            it.href ? (
              <a key={it.label} role="menuitem" href={it.href} target="_blank" rel="noreferrer" onClick={() => close(false)}>
                {it.icon}
                {it.label}
              </a>
            ) : (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  it.onSelect?.();
                }}
              >
                {it.icon}
                {it.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

export interface PickOption {
  value: string;
  label: string;
}

/**
 * Pick one from a list. It grows out of its own button, opens whichever way has room, sits above
 * dialogs, and works by mouse, touch and keyboard. Long lists get a search box.
 */
export function PickMenu({
  value,
  options,
  onChange,
  label,
  prefix,
  className = "",
  style,
}: {
  value: string;
  options: PickOption[];
  onChange: (value: string) => void;
  /** What is being picked, for screen readers */
  label: string;
  /** Quiet word before the current pick, such as "Sort by" */
  prefix?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [query, setQuery] = useState("");
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();
  const searchable = options.length > 10;
  const current = options.find((o) => o.value === value) ?? options[0];
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];

  const close = useCallback((refocus = true) => {
    setClosing(true);
    if (refocus) btn.current?.focus({ preventScroll: true });
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
      setQuery("");
    }, 120);
  }, []);

  useIsoLayoutEffect(() => {
    const el = menu.current;
    const b = btn.current;
    if (!open || !el || !b) return;
    // The top layer keeps the menu clear of dialogs and cropped cards
    el.showPopover?.();
    const place = () => {
      const r = b.getBoundingClientRect();
      const gap = 8;
      const below = window.innerHeight - r.bottom - gap * 2;
      const above = r.top - gap * 2;
      const up = below < Math.min(el.scrollHeight, 260) && above > below;
      const width = Math.min(Math.max(r.width, 200), window.innerWidth - 24);
      const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
      el.style.width = `${width}px`;
      el.style.left = `${left}px`;
      el.style.top = up ? "auto" : `${r.bottom + gap}px`;
      el.style.bottom = up ? `${window.innerHeight - r.top + gap}px` : "auto";
      el.style.maxHeight = `${Math.min(340, Math.max(140, up ? above : below))}px`;
      el.style.transformOrigin = `${r.left + r.width / 2 - left}px ${up ? "100%" : "0"}`;
    };
    place();
    const picked = el.querySelector<HTMLElement>('[aria-selected="true"]') ?? items()[0];
    const search = el.querySelector<HTMLElement>("input");
    // On a phone, focusing the search box would throw the keyboard over the list
    const first = search && window.matchMedia("(pointer: fine)").matches ? search : picked;
    first?.focus({ preventScroll: true });
    if (picked) el.scrollTop = picked.offsetTop - el.clientHeight / 2;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!el.contains(t) && !b.contains(t)) close(false);
    };
    const moved = (e: Event) => {
      if (!el.contains(e.target as Node)) place();
    };
    document.addEventListener("pointerdown", down);
    window.addEventListener("scroll", moved, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", down);
      window.removeEventListener("scroll", moved, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [open, close]);

  function pick(v: string) {
    close();
    if (v !== value) onChange(v);
  }

  function onMenuKey(e: React.KeyboardEvent) {
    const inSearch = (e.target as HTMLElement).tagName === "INPUT";
    if (e.key === "Escape") {
      // A dialog behind the menu listens on the same document, and must stay open
      e.nativeEvent.stopImmediatePropagation();
      close();
      return;
    }
    if (e.key === "Tab") return close();
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (inSearch && e.key === "Enter") {
      e.preventDefault();
      if (shown[0]) pick(shown[0].value);
      return;
    }
    const to =
      e.key === "ArrowDown"
        ? (i + 1) % all.length
        : e.key === "ArrowUp"
          ? (i <= 0 ? all.length : i) - 1
          : !inSearch && e.key === "Home"
            ? 0
            : !inSearch && e.key === "End"
              ? all.length - 1
              : -1;
    if (to >= 0) {
      e.preventDefault();
      all[to]?.focus();
      return;
    }
    // Typing letters jumps to the first match, as a normal selector does
    if (!inSearch && e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      all.find((n) => n.textContent?.toLowerCase().startsWith(typed.current.text))?.focus();
    }
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${current?.label ?? ""}`}
        className={`mk-pick mk-press ${className}`}
        style={style}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="mk-pick-now">
          {prefix && <i>{prefix} </i>}
          {current?.label}
        </span>
        <ChevronDown className="mk-pick-chev" aria-hidden="true" />
      </button>
      {open && (
        <div ref={menu} popover="manual" data-closing={closing} className="mk-menu mk-pick-menu" onKeyDown={onMenuKey}>
          {searchable && (
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label={`Search ${label.toLowerCase()}`}
              className="mk-pick-search"
            />
          )}
          <div id={id} role="listbox" aria-label={label}>
            {shown.map((o) => (
              <button
                key={o.value}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={o.value === value}
                onPointerMove={(e) => e.pointerType === "mouse" && e.currentTarget.focus({ preventScroll: true })}
                onClick={() => pick(o.value)}
              >
                {o.label}
                {o.value === value && <Check aria-hidden="true" />}
              </button>
            ))}
          </div>
          {shown.length === 0 && <p className="mk-pick-none">Nothing matches. Try fewer letters.</p>}
        </div>
      )}
    </>
  );
}

let lastPoint: { x: number; y: number; at: number } | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (e) => {
      lastPoint = { x: e.clientX, y: e.clientY, at: Date.now() };
    },
    { passive: true, capture: true }
  );
}

/** A dialog that opens from the point that was pressed. */
export function OriginDialog({
  onClose,
  labelledBy,
  children,
  className = "",
}: {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useIsoLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    if (lastPoint && Date.now() - lastPoint.at < 900) {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const left = (window.innerWidth - w) / 2;
      const top = (window.innerHeight - h) / 2;
      el.style.transformOrigin = `${lastPoint.x - left}px ${lastPoint.y - top}px`;
    }
  }, []);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = panel.current;
    el?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab" || !el) return;
      const f = [
        ...el.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex="0"]'
        ),
      ].filter((n) => n.offsetParent);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="mk-dialog-veil fixed inset-0 z-[66] flex items-center justify-center p-4 backdrop-blur-sm"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`mk-dialog max-h-[90dvh] w-full max-w-md overflow-y-auto outline-none ${className}`}
      >
        {children}
      </div>
    </div>
  );
}

/* 8. The icon unrolls into the field and slides aside. */
export function SearchExpand({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  const [open, setOpen] = useState(Boolean(value));
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);

  function show() {
    const w = root.current?.offsetWidth ?? 280;
    root.current?.style.setProperty("--slide", `${-(w - 42)}px`);
    setOpen(true);
    input.current?.focus();
  }

  return (
    <div ref={root} className="mk-search" data-open={open || Boolean(value)}>
      <input
        ref={input}
        value={value}
        tabIndex={open ? 0 : -1}
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => !value && setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onChange("");
            setOpen(false);
            input.current?.blur();
          }
        }}
      />
      <button
        type="button"
        className="mk-search-x"
        tabIndex={open ? 0 : -1}
        aria-label="Clear search"
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          onChange("");
          setOpen(false);
        }}
      >
        <X className="h-4 w-4" />
      </button>
      <button type="button" className="mk-search-icon" aria-label={label} aria-expanded={open} onClick={show}>
        <Search className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

/* 9. The bubble swings with how fast it is dragged. */
export function VelocityTilt({
  children,
  className = "",
  returnHome = false,
  style,
}: {
  children: ReactNode;
  className?: string;
  /** Spring back to the start when let go. */
  returnHome?: boolean;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useRef(new Spring(0, 420, 34));
  const y = useRef(new Spring(0, 420, 34));
  const tilt = useRef(new Spring(0, 130, 9));
  const dragged = useRef(false);
  const grab = useRef<{ px: number; py: number; ox: number; oy: number; id: number; moved: boolean } | null>(null);

  const run = useLoop((dt) => {
    const a = x.current.step(dt);
    const b = y.current.step(dt);
    tilt.current.target = Math.max(-34, Math.min(34, x.current.velocity * 0.035));
    const c = tilt.current.step(dt);
    if (ref.current) {
      ref.current.style.transform = `translate(${x.current.value}px, ${y.current.value}px) rotate(${tilt.current.value}deg)`;
    }
    return a || b || c;
  });

  const release = () => {
    const g = grab.current;
    if (!g) return;
    grab.current = null;
    dragged.current = g.moved;
    if (!g.moved) return;
    if (returnHome) {
      x.current.target = 0;
      y.current.target = 0;
    } else if (ref.current) {
      // Carry the throw a little, then keep the element on screen
      const nx = x.current.target + x.current.velocity * 0.12;
      const ny = y.current.target + y.current.velocity * 0.12;
      const r = ref.current.getBoundingClientRect();
      const left = r.left - x.current.value;
      const top = r.top - y.current.value;
      x.current.target = Math.max(8 - left, Math.min(window.innerWidth - r.width - 8 - left, nx));
      y.current.target = Math.max(8 - top, Math.min(window.innerHeight - r.height - 8 - top, ny));
    }
    run();
  };

  return (
    <div
      ref={ref}
      className={`mk-tilt ${className}`}
      style={{ transformOrigin: "50% 0%", ...style }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        dragged.current = false;
        grab.current = {
          px: e.clientX,
          py: e.clientY,
          ox: x.current.value,
          oy: y.current.value,
          id: e.pointerId,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        const g = grab.current;
        if (!g) return;
        const dx = e.clientX - g.px;
        const dy = e.clientY - g.py;
        if (!g.moved && Math.hypot(dx, dy) < 5) return;
        if (!g.moved) {
          g.moved = true;
          ref.current?.setPointerCapture(g.id);
        }
        x.current.target = g.ox + dx;
        y.current.target = g.oy + dy;
        run();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClickCapture={(e) => {
        // A drag must not count as a click on what is inside
        if (dragged.current) {
          dragged.current = false;
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      {children}
    </div>
  );
}

/* 10. A heart that fills like a glass, sloshes, then settles. */
const HEART =
  "M50 88C22 68 8 52 8 33 8 19 19 9 31 9c8 0 15 4 19 11 4-7 11-11 19-11 12 0 23 10 23 24 0 19-14 35-42 55Z";

export function LiquidHeart({
  value,
  size = 96,
  color = "var(--ui-accent, #AF390A)",
  children,
}: {
  /** 0 to 1 */
  value: number;
  size?: number;
  color?: string;
  children?: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const front = useRef<SVGPathElement>(null);
  const back = useRef<SVGPathElement>(null);
  const root = useRef<HTMLSpanElement>(null);
  const level = useRef(new Spring(0, 34, 7));
  const slosh = useRef(0);
  const phase = useRef(0);
  const goal = Math.max(0, Math.min(1, value));

  const draw = useCallback(() => {
    const topY = 90 - level.current.value * 82;
    const wave = (amp: number, shift: number) => {
      let d = `M0 100V${(topY + Math.sin(phase.current + shift) * amp).toFixed(2)}`;
      for (let i = 5; i <= 100; i += 5) {
        d += `L${i} ${(topY + Math.sin(phase.current + shift + i * 0.085) * amp).toFixed(2)}`;
      }
      return `${d}V100Z`;
    };
    front.current?.setAttribute("d", wave(slosh.current, 0));
    back.current?.setAttribute("d", wave(slosh.current * 1.3, 1.9));
  }, []);

  const run = useLoop((dt) => {
    const moving = level.current.step(dt);
    slosh.current = Math.min(9, slosh.current + Math.abs(level.current.velocity) * dt * 26);
    slosh.current *= Math.exp(-1.25 * dt);
    phase.current += dt * 7;
    draw();
    return moving || slosh.current > 0.12;
  });

  const first = useRef(true);
  useEffect(() => {
    const go = () => {
      if (prefersReduced()) {
        level.current.value = level.current.target = goal;
        draw();
        return;
      }
      level.current.target = goal;
      slosh.current = Math.max(slosh.current, 5);
      run();
    };
    if (!first.current) return go();
    // Pour only once it can be seen
    const el = root.current;
    if (!el) return;
    draw();
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      first.current = false;
      io.disconnect();
      go();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [goal, run, draw]);

  return (
    <span
      ref={root}
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      onPointerEnter={() => {
        if (prefersReduced() || first.current) return;
        slosh.current = Math.max(slosh.current, 3.5);
        run();
      }}
    >
      <svg viewBox="0 0 100 96" width={size} height={size} aria-hidden="true">
        <defs>
          <clipPath id={`h${id}`}>
            <path d={HEART} />
          </clipPath>
        </defs>
        <path d={HEART} fill={color} opacity="0.14" />
        <g clipPath={`url(#h${id})`}>
          <path ref={back} fill={color} opacity="0.45" />
          <path ref={front} fill={color} />
        </g>
        <path d={HEART} fill="none" stroke={color} strokeWidth="2.4" opacity="0.75" />
      </svg>
      {children && <span className="absolute inset-0 grid place-items-center pb-[8%]">{children}</span>}
    </span>
  );
}

/** Counts up to a number once it is on screen. */
export function CountUp({ value, format = (n) => String(n) }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const fmt = useRef(format);
  useEffect(() => {
    fmt.current = format;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReduced()) {
      el.textContent = fmt.current(value);
      return;
    }
    let raf = 0;
    const from = shown.current;
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      shown.current = from + (value - from) * (1 - Math.pow(1 - t, 4));
      el.textContent = fmt.current(Math.round(shown.current));
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span ref={ref} className="tabular-nums">
      {format(value)}
    </span>
  );
}
