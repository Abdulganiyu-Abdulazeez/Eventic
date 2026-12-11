"use client";

import { useEffect, useRef, useState } from "react";

interface GrandMotionStageProps {
  primaryColor: string;
  secondaryColor: string;
  rootSelector?: string;
}

/**
 * Grand-tier motion graphics layer:
 * 1. Top luminous scroll-progress ribbon matched to the event's two-colour palette
 * 2. Subtle ambient floating bokeh / light flares in the background
 * 3. Smooth scroll-reveal choreography on every page section (IntersectionObserver)
 */
export function GrandMotionStage({
  primaryColor,
  secondaryColor,
  rootSelector = "[data-grand-motion-root]",
}: GrandMotionStageProps) {
  const [scrollProgress, setScrollProgress] = useState(0);
  const observedRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function updateProgress() {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)));
    }

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });

    if (!reducedMotion) {
      const root = document.querySelector(rootSelector);
      const targets = root ? Array.from(root.querySelectorAll("section")) : [];

      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add("grand-reveal-visible");
              observer.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
      );
      observedRef.current = observer;

      targets.forEach((el, idx) => {
        // Keep the very first hero section visible immediately on first paint
        if (idx === 0) {
          el.classList.add("grand-reveal-visible");
          return;
        }
        el.classList.add("grand-reveal-item");
        observer.observe(el);
      });
    }

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      observedRef.current?.disconnect();
    };
  }, [rootSelector]);

  return (
    <>
      {/* Luminous scroll progress bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-0 z-[65] h-[3px] bg-transparent"
      >
        <div
          className="h-full transition-[width] duration-150 ease-out"
          style={{
            width: `${scrollProgress}%`,
            background: `linear-gradient(90deg, ${primaryColor}, ${secondaryColor})`,
            boxShadow: `0 0 12px ${secondaryColor}99`,
          }}
        />
      </div>

      {/* Subtle ambient drifting light orbs (purely decorative, non-blocking) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="grand-orb-one absolute -left-24 top-20 h-72 w-72 rounded-full blur-3xl"
          style={{ backgroundColor: `${primaryColor}1A` }}
        />
        <div
          className="grand-orb-two absolute -right-24 top-1/3 h-80 w-80 rounded-full blur-3xl"
          style={{ backgroundColor: `${secondaryColor}22` }}
        />
        <div
          className="grand-orb-three absolute bottom-10 left-1/3 h-64 w-64 rounded-full blur-3xl"
          style={{ backgroundColor: `${primaryColor}14` }}
        />
      </div>
    </>
  );
}
