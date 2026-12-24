"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import type { EventRecord } from "@/lib/types";
import type { TemplateId } from "@/lib/event-design";
import { prefersReduced } from "@/components/motion/kit";
import { ArchOutline, Burst, StarLattice, Weave } from "./ornaments";

/**
 * The welcome screen. Each template opens in its own way: curtains part, cloth unravels,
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
}: {
  event: EventRecord;
  template: TemplateId;
  dateLabel: string;
  hasMusic: boolean;
  /** Fires inside the tap, so music is allowed to start. */
  onOpenStart: () => void;
  onOpened: () => void;
  corner?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  function open() {
    const el = root.current;
    if (!el || busy.current) return;
    busy.current = true;
    onOpenStart();
    if (prefersReduced()) {
      gsap.to(el, { opacity: 0, duration: 0.3, onComplete: onOpened });
      return;
    }
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline({ onComplete: onOpened });
    tl.to(q("[data-open-copy]"), { opacity: 0, y: -18, duration: 0.45, stagger: 0.05, ease: "power2.out" });

    if (template === "velvet") {
      tl.to(q("[data-valance]"), { yPercent: -110, duration: 1.3, ease: "power2.inOut" }, 0.7)
        .to(q("[data-half='l']"), { xPercent: -104, scaleX: 0.55, skewY: 3, duration: 1.9, ease: "power3.inOut" }, 0.4)
        .to(q("[data-half='r']"), { xPercent: 104, scaleX: 0.55, skewY: -3, duration: 1.9, ease: "power3.inOut" }, 0.4);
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
        <>
          <div className="ev-drape ev-drape-l" data-half="l" />
          <div className="ev-drape ev-drape-r" data-half="r" />
          <div className="ev-valance" data-valance />
        </>
      )}
      {template === "loom" && <Weave id="open" strips={9} className="absolute inset-0" />}
      {template === "mihrab" && (
        <div className="ev-doors" data-doors>
          {(["l", "r"] as const).map((side) => (
            <div key={side} className="ev-door" data-door={side}>
              <StarLattice className="ev-door-lattice" cols={4} rows={8} />
              <ArchOutline className="ev-door-arch" />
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

      {corner && <div className="absolute left-4 top-4 z-10">{corner}</div>}

      <div className="ev-open-copy">
        <p data-open-copy className="ev-open-line">You are invited by</p>
        <h1 data-open-copy className="ev-open-names">{event.celebrantNames}</h1>
        <p data-open-copy className="ev-open-line">
          {event.subtitle}
          <br />
          {dateLabel}, {event.city}
        </p>
        <div data-open-copy>
          <button type="button" autoFocus onClick={open} className="ev-open-btn">
            Open the invitation
          </button>
          {hasMusic && <p className="mt-4 text-sm opacity-75">Music plays when it opens</p>}
        </div>
      </div>
    </div>
  );
}
