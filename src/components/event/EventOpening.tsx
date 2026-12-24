"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import type { EventRecord } from "@/lib/types";
import type { TemplateId } from "@/lib/event-design";
import { prefersReduced } from "@/components/motion/kit";
import { Curtain } from "./Curtain";
import { Burst, FrameLines, FramePattern, Weave } from "./ornaments";

/**
 * The welcome screen. A tap anywhere opens it, each template in its own way: curtains draw back, cloth unravels,
 * doors swing, the moon widens, or the whole thing bursts.
 */
export function EventOpening({
  event,
  template,
  dateLabel,
  hasMusic,
  onOpenStart,
  onOpened,
  corner,
  still = false,
}: {
  event: EventRecord;
  template: TemplateId;
  dateLabel: string;
  hasMusic: boolean;
  /** Fires inside the tap, so music is allowed to start. */
  onOpenStart: () => void;
  onOpened: () => void;
  corner?: ReactNode;
  /** Inside the landing page demo it must not take the keyboard away from the page around it. */
  still?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const cloth = useRef({ open: 0 });

  function open() {
    const el = root.current;
    if (!el || busy.current) return;
    busy.current = true;
    (document.activeElement as HTMLElement | null)?.blur();
    onOpenStart();
    if (prefersReduced()) {
      gsap.to(el, { opacity: 0, duration: 0.3, onComplete: onOpened });
      return;
    }
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline({ onComplete: onOpened });
    tl.to(q("[data-open-copy]"), { opacity: 0, y: -18, duration: 0.45, stagger: 0.05, ease: "power2.out" });

    if (template === "velvet") {
      // The cloth eases itself, rail first and hem after. It ends exactly where the hero's own curtains hang.
      tl.to(cloth.current, { open: 1, duration: 2.7, ease: "none" }, 0.2).to(el, { opacity: 0, duration: 0.35, ease: "none" }, 2.9);
    } else if (template === "loom") {
      tl.to(q("[data-strip='down']"), { yPercent: 102, duration: 1.1, ease: "power3.inOut", stagger: 0.07 }, 0.3)
        .to(q("[data-strip='up']"), { yPercent: -102, duration: 1.1, ease: "power3.inOut", stagger: 0.07 }, 0.36);
    } else if (template === "mihrab") {
      tl.to(q("[data-door='l']"), { rotateY: -104, duration: 1.7, ease: "power2.inOut" }, 0.35)
        .to(q("[data-door='r']"), { rotateY: 104, duration: 1.7, ease: "power2.inOut" }, 0.35)
        .to(q("[data-doors]"), { scale: 1.7, duration: 1.7, ease: "power2.in" }, 0.75)
        .to(el, { opacity: 0, duration: 0.45, ease: "power1.out" }, 1.95);
    } else if (template === "garden") {
      tl.to(q("[data-moon]"), { scale: 1.12, duration: 0.5, ease: "power2.out" }, 0.1).to(
        el,
        { "--hole": "150vmax", duration: 1.8, ease: "power2.inOut" },
        0.45
      );
    } else {
      tl.to(q("[data-pop]"), { scale: 26, rotate: 90, duration: 1.1, ease: "power3.in" }, 0.1).to(
        q("[data-slice]"),
        { yPercent: (i) => (i % 2 ? 105 : -105), rotate: (i) => (i % 2 ? 5 : -5), duration: 0.9, stagger: 0.05, ease: "power3.inOut" },
        1.1
      ).set(q("[data-pop]"), { opacity: 0 }, 1.1);
    }
  }

  return (
    <div
      ref={root}
      className={`ev-open ev-open-${template}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Invitation from ${event.celebrantNames}`}
    >
      {template === "velvet" && (
        <Curtain side="both" drive={cloth} className="absolute inset-0" />
      )}
      {template === "loom" && <Weave id="open" strips={9} className="absolute inset-0" />}
      {template === "mihrab" && (
        <div className="ev-doors" data-doors>
          {(["l", "r"] as const).map((side) => (
            <div key={side} className="ev-door" data-door={side}>
              <FramePattern className="ev-door-lattice" cols={4} rows={8} />
              <FrameLines className="ev-door-arch" />
            </div>
          ))}
        </div>
      )}
      {template === "garden" && <div className="ev-moon" data-moon />}
      {template === "carnival" && (
        <>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="ev-slice" data-slice style={{ left: `${i * 16.67}%` }} />
          ))}
          <span className="ev-pop" data-pop>
            <Burst />
          </span>
        </>
      )}

      <button type="button" autoFocus={!still} onClick={open} aria-label="Open the invitation" className="ev-open-tap" />
      {corner && <div className="absolute left-4 top-4 z-10">{corner}</div>}

      <div className="ev-open-copy">
        <p data-open-copy className="ev-open-line">You are invited by</p>
        <h1 data-open-copy className="ev-open-names">{event.celebrantNames}</h1>
        <p data-open-copy className="ev-open-line">
          {event.subtitle}
          <br />
          {dateLabel}, {event.city}
        </p>
        <p data-open-copy className="ev-open-hint">
          Tap anywhere to open
          {hasMusic && <span>Music will play</span>}
        </p>
      </div>
    </div>
  );
}
