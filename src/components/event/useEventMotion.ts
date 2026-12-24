"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import type { TemplateId } from "@/lib/event-design";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * All scroll and entrance choreography for an event site. Pinned scenes use CSS sticky,
 * so nothing here moves DOM nodes that React owns. If this never runs, everything on the
 * page is simply visible.
 */
export function useEventMotion(root: RefObject<HTMLElement | null>, template: TemplateId, open: boolean) {
  // Scroll scenes
  useIso(() => {
    const el = root.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger, SplitText);
    const mm = gsap.matchMedia(el);

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const all = (s: string) => gsap.utils.toArray<HTMLElement>(s, el);
      const scrub = (trigger: Element, start: string, end: string, amount = 0.6) => ({
        trigger,
        start,
        end,
        scrub: amount,
      });

      const bar = el.querySelector("[data-progress]");
      if (bar) {
        gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: scrub(el, "top top", "bottom bottom", 0.3) });
      }

      const hero = el.querySelector<HTMLElement>("#hero");
      if (hero && template === "velvet") {
        gsap
          .timeline({ scrollTrigger: scrub(hero, "top top", "bottom bottom") })
          .fromTo("[data-velvet-photo]", { clipPath: "inset(0% 0% 0% 0% round 0px)", scale: 1.12 }, { clipPath: "inset(9% 14% 9% 14% round 28px)", scale: 1, ease: "none" }, 0)
          .to("[data-tie='l']", { xPercent: -70, ease: "none" }, 0)
          .to("[data-tie='r']", { xPercent: 70, ease: "none" }, 0)
          .to("[data-name='l']", { xPercent: -16, ease: "none" }, 0)
          .to("[data-name='r']", { xPercent: 16, ease: "none" }, 0);
      }
      if (hero && template === "mihrab") {
        gsap.to(".ev-lattice", { yPercent: 16, rotate: 5, ease: "none", scrollTrigger: scrub(hero, "top top", "bottom top") });
      }
      if (hero && template === "garden") {
        gsap.to("[data-oval]", { yPercent: 14, ease: "none", scrollTrigger: scrub(hero, "top top", "bottom top") });
      }
      if (hero && template === "carnival") {
        all("[data-marquee]").forEach((row) => {
          const dir = Number(row.dataset.marquee);
          const loop = gsap.fromTo(row, { xPercent: dir > 0 ? 0 : -50 }, { xPercent: dir > 0 ? -50 : 0, duration: 38, ease: "none", repeat: -1 });
          // Scrolling pushes the names along faster
          ScrollTrigger.create({
            trigger: hero,
            start: "top bottom",
            end: "bottom top",
            onToggle: (s) => (s.isActive ? loop.play() : loop.pause()),
            onUpdate: (s) => {
              gsap.to(loop, { timeScale: 1 + Math.min(7, Math.abs(s.getVelocity()) / 260), duration: 0.2, overwrite: true });
              gsap.to(loop, { timeScale: 1, duration: 1.2, delay: 0.25 });
            },
          });
        });
      }

      // Velvet programme: the acts travel sideways while the section holds still
      const acts = el.querySelector<HTMLElement>("[data-acts]");
      const track = el.querySelector<HTMLElement>("[data-acts-track]");
      if (acts && track && window.matchMedia("(min-width: 900px)").matches) {
        gsap.to(track, {
          x: () => -Math.max(0, track.scrollWidth - window.innerWidth),
          ease: "none",
          scrollTrigger: { trigger: acts, start: "top top", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true },
        });
      }

      const line = el.querySelector<HTMLElement>("[data-line]");
      if (line) {
        gsap.fromTo("[data-thread]", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: scrub(line, "top 75%", "bottom 60%", 0.4) });
      }
      // Vines grow with the scroll, leaves opening behind the tip
      all(".ev-line-vine").forEach((v) => {
        const leaves = v.querySelectorAll("[data-leaf],[data-bloom]");
        gsap
          .timeline({ scrollTrigger: scrub(v, "top 80%", "bottom 65%", 0.5) })
          .fromTo(v.querySelector("[data-stem]"), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1, ease: "none" }, 0)
          .from(leaves, { scale: 0.05, opacity: 0, duration: 0.12, stagger: 0.86 / Math.max(1, leaves.length), ease: "power2.out" }, 0.02);
      });

      // Headings, one treatment per template
      const splits: SplitText[] = [];
      all("[data-headline]").forEach((h) => {
        const st = { trigger: h, start: "top 96%", once: true };
        const byLetter = template === "carnival" || template === "loom";
        const split = new SplitText(h, { type: byLetter ? "words,chars" : "words", mask: template === "carnival" ? undefined : "words" });
        splits.push(split);
        const parts = byLetter ? split.chars : split.words;
        if (template === "carnival") gsap.from(parts, { y: -46, rotate: () => gsap.utils.random(-30, 30), opacity: 0, duration: 0.6, stagger: 0.016, ease: "bounce.out", scrollTrigger: st });
        else if (template === "loom") gsap.from(parts, { yPercent: (i) => (i % 2 ? 110 : -110), duration: 0.5, stagger: 0.012, ease: "power3.out", scrollTrigger: st });
        else gsap.from(parts, { yPercent: 112, rotate: template === "garden" ? 5 : 0, duration: 0.65, stagger: 0.045, ease: "power4.out", scrollTrigger: st });
      });

      // Content enters in the template's own material
      // It starts mostly visible and settles fast, so a jump from the menu never lands on a blank screen
      const enter: Record<TemplateId, gsap.TweenVars> = {
        velvet: { clipPath: "inset(0% 12% 0% 12%)", opacity: 0.5, ease: "power3.out" },
        loom: { clipPath: "inset(0% 18% 0% 0%)", opacity: 0.6, ease: "power3.out" },
        mihrab: { y: 34, opacity: 0.45, ease: "power3.out" },
        garden: { opacity: 0.45, scale: 0.95, rotate: -2, ease: "power3.out" },
        carnival: { opacity: 0.6, scale: 0.88, rotate: () => gsap.utils.random(-9, 9), ease: "back.out(1.9)" },
      };
      ScrollTrigger.batch(all("[data-reveal]"), {
        start: "top 96%",
        once: true,
        onEnter: (els) =>
          gsap.from(els, { ...enter[template], duration: 0.45, stagger: 0.05, clearProps: "clipPath,opacity,transform" }),
      });

      all(".ev-venue-photo").forEach((p) =>
        gsap.fromTo(p, { yPercent: -9 }, { yPercent: 9, ease: "none", scrollTrigger: scrub(p.parentElement!, "top bottom", "bottom top", true as unknown as number) })
      );

      let t: ReturnType<typeof setTimeout>;
      const ro = new ResizeObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => ScrollTrigger.refresh(), 180);
      });
      ro.observe(el);
      return () => {
        clearTimeout(t);
        ro.disconnect();
        splits.forEach((s) => s.revert());
      };
    });
    return () => mm.revert();
  }, [template, root]);

  // Hero entrance, held until the invitation starts to open
  useIso(() => {
    const el = root.current;
    if (!el || !open) return;
    const mm = gsap.matchMedia(el);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const has = (s: string) => el.querySelector(s);
      const tl = gsap.timeline({ delay: 0.25 });
      if (template === "velvet") {
        tl.from("[data-velvet-photo] > *", { scale: 1.25, duration: 2.6, ease: "power2.out" }, 0)
          .from("[data-name]", { yPercent: 60, opacity: 0, duration: 1.3, stagger: 0.14, ease: "power4.out" }, 1.1);
      } else if (template === "loom") {
        tl.from(".ev-hero-loom [data-strip='down']", { yPercent: -101, duration: 1.2, stagger: 0.09, ease: "power3.out" }, 0)
          .from(".ev-hero-loom [data-strip='up']", { yPercent: 101, duration: 1.2, stagger: 0.09, ease: "power3.out" }, 0.05)
          .from("[data-patch]", { clipPath: "inset(0% 0% 100% 0%)", duration: 0.9, ease: "power3.inOut" }, 0.7)
          .fromTo("[data-stretch]", { "--wdth": 50 }, { "--wdth": 132, duration: 1.4, stagger: 0.12, ease: "power3.out" }, 1);
      } else if (template === "mihrab") {
        tl.fromTo(".ev-hero-mihrab [data-draw]", { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, stagger: { amount: 1.1, from: "center" }, ease: "power2.inOut" }, 0)
          // These lines keep their width when stretched, which also stretches their dashes, so they need longer ones
          .fromTo(".ev-hero-mihrab [data-frame-line]", { strokeDasharray: 4, strokeDashoffset: 4 }, { strokeDashoffset: 0, duration: 2.6, stagger: 0.2, ease: "power1.inOut", clearProps: "strokeDasharray,strokeDashoffset" }, 0)
          .from("[data-arch]", { yPercent: 14, opacity: 0, duration: 1.5, ease: "power3.out" }, 0.5);
      } else if (template === "garden") {
        tl.fromTo(".ev-hero-garden [data-stem]", { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 3, ease: "power1.inOut" }, 0);
        el.querySelectorAll(".ev-hero-garden .ev-vine").forEach((v) => {
          tl.from(v.querySelectorAll("[data-leaf],[data-bloom]"), { scale: 0.05, opacity: 0, duration: 0.6, stagger: 0.12, ease: "back.out(2)" }, 0.35);
        });
        tl.from("[data-oval]", { scale: 0.86, opacity: 0, duration: 1.6, ease: "power3.out" }, 0.3);
      } else {
        tl.from(".ev-marquee", { opacity: 0, scale: 1.2, duration: 0.8, ease: "power3.out" }, 0);
        if (has("[data-pop-in]")) tl.from("[data-pop-in]", { scale: 0.4, rotate: -30, opacity: 0, duration: 1, ease: "back.out(1.8)" }, 0.25);
        tl.from(".ev-datebadge", { scale: 0.3, rotate: 160, opacity: 0, duration: 0.9, ease: "back.out(2)" }, 0.6);
      }
      tl.from("[data-hero-in]", { y: 26, opacity: 0, duration: 0.9, stagger: 0.1, ease: "power3.out" }, template === "carnival" ? 0.5 : 1.15);
    });
    return () => mm.revert();
  }, [template, open, root]);
}
