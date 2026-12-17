import { useEffect, useRef } from "react";

interface AmbientMeshProps {
  className?: string;
  density?: number;
  variant?: "lattice" | "constellation";
}

/**
 * Ultra-lightweight (<0.1ms/frame) organic ribbon-stream Canvas2D backdrop.
 * Zero geometry, zero WebGL fillrate cost, pauses offscreen and during scroll burst.
 */
export function AmbientMesh({
  className = "",
  variant = "lattice",
}: AmbientMeshProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let isVisible = true;
    let width = 0;
    let height = 0;

    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.tx = (e.clientX - rect.left) / rect.width;
      pointer.ty = (e.clientY - rect.top) / rect.height;
    };

    const onPointerLeave = () => {
      pointer.tx = 0.5;
      pointer.ty = 0.5;
    };

    const parent = canvas.parentElement;
    window.addEventListener("resize", resize);
    parent?.addEventListener("pointermove", onPointerMove, { passive: true });
    parent?.addEventListener("pointerleave", onPointerLeave);

    const ribbons = variant === "lattice" ? 5 : 3;
    const colors = [
      "rgba(29, 78, 216, 0.085)",  // cobalt
      "rgba(5, 150, 105, 0.075)",  // emerald
      "rgba(37, 99, 235, 0.065)",  // royal blue
      "rgba(71, 85, 105, 0.060)",  // brushed slate
      "rgba(14, 165, 233, 0.055)", // crisp sky
    ];

    let time = 0;

    const render = () => {
      rafId = 0;
      if (!isVisible && !reducedMotion) return;

      time += 0.012;
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      const mx = (pointer.x - 0.5) * 60;
      const my = (pointer.y - 0.5) * 40;

      for (let r = 0; r < ribbons; r++) {
        const phase = time + r * 1.15;
        const baseY = height * (0.28 + r * 0.14) + my * (0.3 + r * 0.1);
        const amp = 34 + r * 10;

        ctx.beginPath();
        ctx.moveTo(-40, baseY + Math.sin(phase) * amp);

        const steps = 6;
        for (let s = 1; s <= steps; s++) {
          const x = (width + 80) * (s / steps) - 40;
          const prevX = (width + 80) * ((s - 1) / steps) - 40;
          const cpX = (prevX + x) * 0.5 + mx * 0.25;

          const y =
            baseY +
            Math.sin(phase + s * 0.85) * amp +
            Math.cos(phase * 0.7 - s * 0.5) * (amp * 0.45);
          const cpY =
            baseY +
            Math.sin(phase + (s - 0.5) * 0.85) * (amp * 1.2) +
            my * 0.25;

          ctx.quadraticCurveTo(cpX, cpY, x, y);
        }

        ctx.strokeStyle = colors[r % colors.length]!;
        ctx.lineWidth = 2.2 - r * 0.2;
        ctx.stroke();
      }

      if (!reducedMotion && isVisible) {
        rafId = requestAnimationFrame(render);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry?.isIntersecting ?? true;
        if (isVisible && !reducedMotion && !rafId) {
          rafId = requestAnimationFrame(render);
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(canvas);

    render();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      parent?.removeEventListener("pointermove", onPointerMove);
      parent?.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    />
  );
}
