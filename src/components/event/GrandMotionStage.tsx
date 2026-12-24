"use client";

import { useEffect, useRef } from "react";
import type { TemplateId } from "@/lib/event-design";
import type { EventType } from "@/lib/types";
import { EVENT_ICONS } from "./eventIcons";

/**
 * Grand plan ambience: a single canvas of drifting matter that belongs to the template
 * (gold dust, threads, petals, confetti), with bubbles carrying icons that suit the event:
 * roses and hearts for a wedding, cakes for a birthday, and so on. It pauses when the tab is
 * hidden and never runs for guests who ask for reduced motion.
 */
export function GrandMotionStage({
  template,
  eventType,
  colors,
}: {
  template: TemplateId;
  eventType: EventType;
  colors: string[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = colors.join();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const palette = key.split(",");
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const size = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const rises = template === "mihrab" || template === "velvet";
    const count = Math.round(30 * Math.min(1, w / 1100 + 0.35));
    const bits = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: 0.4 + Math.random() * 0.9,
      p: Math.random() * 6.3,
      s: 0.5 + Math.random(),
      c: palette[i % palette.length],
    }));

    const icons = (EVENT_ICONS[eventType] ?? EVENT_ICONS.other).map((layers) =>
      layers.map(([mode, d]) => [mode, new Path2D(d)] as const)
    );
    // Bubbles keep to the sides so they do not sit on what guests are reading
    const bubbles = Array.from({ length: w < 700 ? 7 : 14 }, (_, i) => {
      const edge = Math.random() * (w < 700 ? 0.05 : w < 1200 ? 0.07 : 0.11);
      return {
        x: (i % 2 ? 1 - edge : edge) * w,
        y: ((i + Math.random()) / (w < 700 ? 7 : 14)) * (h + 120),
        r: (w < 700 ? 15 : 21) + Math.random() * 12,
        p: Math.random() * 6.3,
        icon: icons[i % icons.length],
        c: palette[i % 2],
      };
    });

    // Step back while guests are filling in a form
    let quiet = 1;
    const forms = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) forms.add(e.target);
        else forms.delete(e.target);
      }
    });
    canvas.closest(".ev")?.querySelectorAll("form, .ev-gift").forEach((f) => io.observe(f));

    let scroll = window.scrollY;
    let push = 0;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      push += (window.scrollY - scroll) * 0.12;
      scroll = window.scrollY;
      push *= 0.9;
      quiet += ((forms.size ? 0 : 1) - quiet) * Math.min(1, dt * 5);
      canvas.style.opacity = quiet.toFixed(2);
      ctx.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.p += dt * b.s;
        b.y += (rises ? -1 : 1) * dt * (template === "carnival" ? 62 : 24) * b.z - push * b.z;
        b.x += Math.sin(b.p) * dt * 24 * b.z;
        if (b.y > h + 40) b.y = -40;
        if (b.y < -40) b.y = h + 40;
        if (b.x > w + 30) b.x = -30;
        if (b.x < -30) b.x = w + 30;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = b.c;
        ctx.strokeStyle = b.c;
        if (template === "velvet" || template === "mihrab") {
          ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(b.p * 1.4));
          ctx.beginPath();
          ctx.arc(0, 0, 1.7 * b.z, 0, 6.3);
          ctx.fill();
        } else if (template === "loom") {
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 1.4;
          ctx.rotate(Math.sin(b.p) * 0.6);
          ctx.beginPath();
          ctx.moveTo(0, -16 * b.z);
          ctx.quadraticCurveTo(9 * Math.sin(b.p * 1.5), 0, 0, 16 * b.z);
          ctx.stroke();
        } else if (template === "garden") {
          ctx.globalAlpha = 0.62;
          ctx.rotate(b.p);
          ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(b.p * 1.3)));
          ctx.beginPath();
          ctx.moveTo(0, -8 * b.z);
          ctx.bezierCurveTo(8 * b.z, -6 * b.z, 6 * b.z, 6 * b.z, 0, 8 * b.z);
          ctx.bezierCurveTo(-6 * b.z, 6 * b.z, -8 * b.z, -6 * b.z, 0, -8 * b.z);
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.85;
          ctx.rotate(b.p * 1.6);
          ctx.scale(1, Math.sin(b.p * 3));
          ctx.fillRect(-4 * b.z, -7 * b.z, 8 * b.z, 14 * b.z);
        }
        ctx.restore();
      }
      for (const b of bubbles) {
        b.p += dt * 0.7;
        b.y -= dt * 17 + push * 0.8;
        if (b.y < -60) b.y = h + 60;
        if (b.y > h + 60) b.y = -60;
        ctx.save();
        ctx.translate(b.x + Math.sin(b.p) * (w < 700 ? 5 : 12), b.y);
        ctx.rotate(Math.sin(b.p * 0.8) * 0.16);
        ctx.fillStyle = b.c;
        ctx.strokeStyle = b.c;
        ctx.globalAlpha = 0.1;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, 6.3);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1;
        ctx.stroke();
        const k = (b.r * 1.16) / 24;
        ctx.scale(k, k);
        ctx.translate(-12, -12);
        ctx.lineWidth = 1.7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (const [mode, path] of b.icon) {
          ctx.globalAlpha = mode === "cut" ? 0.6 : 0.72;
          ctx.strokeStyle = mode === "cut" ? "#000" : b.c;
          if (mode === "fill") ctx.fill(path);
          else ctx.stroke(path);
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    const visible = () => {
      cancelAnimationFrame(raf);
      if (document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    visible();
    document.addEventListener("visibilitychange", visible);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [template, eventType, key]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] h-full w-full" />;
}
