"use client";

import { useEffect, useRef } from "react";
import type { EventType } from "@/lib/types";
import { getCursorEffectForEventType } from "@/lib/theme-engine";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  rotation: number;
  vRot: number;
  color: string;
  alt: boolean;
}

interface EventCursorEffectProps {
  eventType: EventType;
  primaryColor: string;
  secondaryColor: string;
  /** The landing page demo moves the pointer itself, so touch screens show it too. */
  demo?: boolean;
}

/**
 * Grand-tier sleek custom cursor halo + event-matched ambient particle trail.
 * Smoothly follows pointer motion with spring interpolation, expands over interactive
 * elements, emits soft sparks on click, and respects reduced-motion / touch devices.
 */
export function EventCursorEffect({
  eventType,
  primaryColor,
  secondaryColor,
  demo = false,
}: EventCursorEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const effect = getCursorEffectForEventType(eventType);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((!finePointer && !demo) || reducedMotion) return;

    const canvas = canvasRef.current;
    const halo = haloRef.current;
    const dot = dotRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);

    const particles: Particle[] = [];
    let pointerX = -200;
    let pointerY = -200;
    let haloX = -200;
    let haloY = -200;
    let pointerVisible = false;
    let hoveringInteractive = false;
    let pointerDown = false;
    let lastSpawnX = -999;
    let lastSpawnY = -999;
    let lastTime = 0;

    function spawnParticle(x: number, y: number, burst = false) {
      const alt = Math.random() > 0.45;
      const isConfetti = effect.id === "confetti";
      const angle = Math.random() * Math.PI * 2;
      const speed = burst ? 1.4 + Math.random() * 2.2 : 0;

      particles.push({
        x: x + (Math.random() - 0.5) * (burst ? 4 : 8),
        y: y + (Math.random() - 0.5) * (burst ? 4 : 8),
        vx: burst
          ? Math.cos(angle) * speed
          : (Math.random() - 0.5) * (isConfetti ? 1.1 : 0.65),
        vy: burst
          ? Math.sin(angle) * speed
          : isConfetti
          ? 0.45 + Math.random() * 0.9
          : -(0.3 + Math.random() * 0.65),
        size: burst
          ? 3.8 + Math.random() * 3.5
          : isConfetti
          ? 5.5 + Math.random() * 3.5
          : 4.5 + Math.random() * 4,
        alpha: burst ? 0.92 : 0.72,
        decay: burst ? 0.026 + Math.random() * 0.014 : 0.017 + Math.random() * 0.012,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.075,
        color: alt ? secondaryColor : primaryColor,
        alt,
      });

      if (particles.length > 56) {
        particles.shift();
      }
    }

    function isInteractiveTarget(target: EventTarget | null): boolean {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          "a, button, input, select, textarea, label, [role='button'], [data-cursor='interactive']"
        )
      );
    }

    function onMove(e: MouseEvent) {
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!pointerVisible) {
        haloX = pointerX;
        haloY = pointerY;
        pointerVisible = true;
      }
      hoveringInteractive = isInteractiveTarget(e.target);

      const now = performance.now();
      const dx = e.clientX - lastSpawnX;
      const dy = e.clientY - lastSpawnY;
      if (dx * dx + dy * dy > 360 && now - lastTime > 30) {
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        lastTime = now;
        spawnParticle(e.clientX, e.clientY, false);
      }
    }

    function onDown(e: MouseEvent) {
      pointerDown = true;
      for (let i = 0; i < 6; i++) {
        spawnParticle(e.clientX, e.clientY, true);
      }
    }

    function onUp() {
      pointerDown = false;
    }

    function onLeave() {
      pointerVisible = false;
    }

    function drawHeart(c: CanvasRenderingContext2D, s: number) {
      c.beginPath();
      c.moveTo(0, s * 0.3);
      c.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s, 0, -s * 0.35);
      c.bezierCurveTo(s * 0.55, -s, s, -s * 0.35, 0, s * 0.3);
      c.closePath();
      c.fill();
    }

    function drawStar(c: CanvasRenderingContext2D, s: number) {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const radius = i % 2 === 0 ? s : s * 0.34;
        const angle = (i * Math.PI) / 4;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    }

    function drawPetal(c: CanvasRenderingContext2D, s: number) {
      c.beginPath();
      c.ellipse(0, 0, s * 0.72, s * 0.36, 0, 0, Math.PI * 2);
      c.fill();
    }

    let rafId = 0;
    function frame() {
      if (!ctx) return;

      // Smooth spring interpolation for sleek outer halo
      haloX += (pointerX - haloX) * 0.18;
      haloY += (pointerY - haloY) * 0.18;

      if (halo && dot) {
        const scale = pointerDown ? 0.78 : hoveringInteractive ? 1.48 : 1;
        halo.style.opacity = pointerVisible ? "1" : "0";
        halo.style.transform = `translate3d(${haloX}px, ${haloY}px, 0) translate(-50%, -50%) scale(${scale})`;
        dot.style.opacity = pointerVisible ? "1" : "0";
        dot.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0) translate(-50%, -50%) scale(${
          pointerDown ? 1.35 : hoveringInteractive ? 0.65 : 1
        })`;
      }

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.3;

        switch (effect.id) {
          case "hearts":
            if (p.alt) {
              ctx.beginPath();
              ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
              ctx.stroke();
            } else {
              drawHeart(ctx, p.size);
            }
            break;
          case "confetti":
            if (p.alt) {
              ctx.fillRect(-p.size * 0.55, -p.size * 0.25, p.size * 1.1, p.size * 0.5);
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, p.size * 0.34, 0, Math.PI * 2);
              ctx.fill();
            }
            break;
          case "stars":
            drawStar(ctx, p.size * 0.85);
            break;
          case "rings":
            ctx.beginPath();
            ctx.arc(-p.size * 0.22, 0, p.size * 0.4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p.size * 0.22, 0, p.size * 0.4, 0, Math.PI * 2);
            ctx.stroke();
            break;
          case "petals":
            drawPetal(ctx, p.size);
            break;
          default:
            drawStar(ctx, p.size * 0.65);
            break;
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    }

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("mouseup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [effect.id, primaryColor, secondaryColor, demo]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[70]"
      />
      <div
        ref={haloRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-[71] h-9 w-9 rounded-full opacity-0 transition-[opacity,background-color] duration-200 ${demo ? "" : "hidden md:block"}`}
        style={{
          border: `1.5px solid ${primaryColor}`,
          boxShadow: `0 0 18px ${secondaryColor}55, inset 0 0 10px ${primaryColor}22`,
          backgroundColor: `${secondaryColor}12`,
          willChange: "transform",
        }}
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-[72] h-2 w-2 rounded-full opacity-0 transition-opacity duration-150 ${demo ? "" : "hidden md:block"}`}
        style={{
          backgroundColor: primaryColor,
          boxShadow: `0 0 8px ${secondaryColor}`,
          willChange: "transform",
        }}
      />
    </>
  );
}
