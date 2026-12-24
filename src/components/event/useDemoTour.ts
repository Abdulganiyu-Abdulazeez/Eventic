"use client";

import { useEffect } from "react";
import gsap from "gsap";

const STOPS = ["#when", "#programme", "#rsvp", "#duas", "#gifts"];

/**
 * Plays an event site by itself inside the landing page: a guest taps the welcome screen, then
 * scrolls through. It is the real page, so whatever the site does, the demo does.
 */
export function useDemoTour(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const say = (eventic: "ready" | "done") => window.parent.postMessage({ eventic }, window.location.origin);
    const hand = { x: window.innerWidth * 0.8, y: window.innerHeight * 0.86 };
    const point = (type = "mousemove") =>
      window.dispatchEvent(new MouseEvent(type, { clientX: hand.x, clientY: hand.y }));
    const move = (x: number, y: number, duration: number) =>
      gsap.to(hand, { x: () => window.innerWidth * x, y: () => window.innerHeight * y, duration, ease: "sine.inOut", onUpdate: () => point() });
    const at = { y: 0 };
    const tl = gsap.timeline({ paused: true, onComplete: () => say("done") });

    tl.add(move(0.5, 0.62, 1.5), 0.3)
      .call(() => {
        point("mousedown");
        document.querySelector<HTMLElement>(".ev-open-tap")?.click();
      })
      .call(() => point("mouseup"), undefined, "+=0.15")
      .add(move(0.78, 0.4, 1.8), "+=0.5")
      .add(move(0.24, 0.55, 2), "+=0.1")
      .addLabel("scroll", "+=0.9");
    STOPS.forEach((id, i) => {
      // Sections are measured when their turn comes, because pinned scenes change the height
      let from = 0;
      let to = 0;
      const wide = id === "#programme" && window.innerWidth >= 900;
      const s = { p: 0 };
      tl.fromTo(s, { p: 0 }, {
        p: 1,
        duration: wide ? 4.2 : 2,
        ease: wide ? "sine.inOut" : "power2.inOut",
        onStart: () => {
          from = window.scrollY;
          const el = document.querySelector(id);
          const box = el?.getBoundingClientRect();
          to = box ? from + box.top + (wide ? box.height - window.innerHeight : -56) : from;
        },
        onUpdate: () => {
          at.y = from + (to - from) * s.p;
          window.scrollTo({ top: at.y, behavior: "instant" });
        },
      }).add(move(i % 2 ? 0.26 : 0.74, 0.35 + (i % 3) * 0.14, 1.5), "<0.4").to({}, { duration: 1 });
    });

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.eventic === "play") tl.play();
      if (e.data?.eventic === "pause") tl.pause();
    };
    window.addEventListener("message", onMessage);
    let live = true;
    document.fonts.ready.then(() => live && say("ready"));
    return () => {
      live = false;
      window.removeEventListener("message", onMessage);
      tl.kill();
    };
  }, [on]);
}
