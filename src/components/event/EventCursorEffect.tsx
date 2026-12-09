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
}

export function EventCursorEffect({
  eventType,
  primaryColor,
  secondaryColor,
}: EventCursorEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effect = getCursorEffectForEventType(eventType);

  useEffect(() => {
    // Only run on fine-pointer desktop devices and respect reduced motion
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return;

    const canvas = canvasRef.current;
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
    let lastSpawnX = -999;
    let lastSpawnY = -999;
    let lastTime = 0;

    function spawnParticle(x: number, y: number) {
      const alt = Math.random() > 0.45;
      const isConfetti = effect.id === "confetti";
      particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * (isConfetti ? 1.4 : 0.75),
        vy: isConfetti
          ? 0.55 + Math.random() * 1.1
          : -(0.35 + Math.random() * 0.7),
        size: isConfetti ? 6 + Math.random() * 4 : 5 + Math.random() * 4.5,
        alpha: 0.85,
        decay: 0.018 + Math.random() * 0.014,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.08,
        color: alt ? secondaryColor : primaryColor,
        alt,
      });

      if (particles.length > 48) {
        particles.shift();
      }
    }

    function onMove(e: MouseEvent) {
      const now = performance.now();
      const dx = e.clientX - lastSpawnX;
      const dy = e.clientY - lastSpawnY;
      if (dx * dx + dy * dy > 320 && now - lastTime > 28) {
        lastSpawnX = e.clientX;
        lastSpawnY = e.clientY;
        lastTime = now;
        spawnParticle(e.clientX, e.clientY);
      }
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
        const radius = i % 2 === 0 ? s : s * 0.36;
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
      c.ellipse(0, 0, s * 0.72, s * 0.38, 0, 0, Math.PI * 2);
      c.fill();
    }

    let rafId = 0;
    function frame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = clampAlpha(p.alpha);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;

        switch (effect.id) {
          case "hearts":
            if (p.alt) {
              ctx.beginPath();
              ctx.arc(0, 0, p.size * 0.52, 0, Math.PI * 2);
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
              ctx.arc(0, 0, p.size * 0.35, 0, Math.PI * 2);
              ctx.fill();
            }
            break;
          case "stars":
            drawStar(ctx, p.size * 0.85);
            break;
          case "rings":
            ctx.beginPath();
            ctx.arc(-p.size * 0.22, 0, p.size * 0.42, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p.size * 0.22, 0, p.size * 0.42, 0, Math.PI * 2);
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

      rafId = requestAnimationFrame(frame);
    }

    window.addEventListener("mousemove", onMove, { passive: true });
    rafId = requestAnimationFrame(frame);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(rafId);
    };
  }, [effect.id, primaryColor, secondaryColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  );
}

function clampAlpha(v: number): number {
  return Math.max(0, Math.min(1, v));
}
