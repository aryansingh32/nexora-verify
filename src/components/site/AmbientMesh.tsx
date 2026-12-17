import { useEffect, useRef } from "react";

interface AmbientMeshProps {
  className?: string;
  density?: number;
  tint?: string;
}

interface Node3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
}

export function AmbientMesh({
  className = "",
  density = 46,
  tint = "37, 99, 235",
}: AmbientMeshProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = { x: 0.5, y: 0.5, active: false };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const nodes: Node3D[] = Array.from({ length: density }, () => ({
      x: (Math.random() - 0.5) * width * 1.1,
      y: (Math.random() - 0.5) * height * 1.1,
      z: Math.random() * 420 + 80,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      vz: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.8 + 1.1,
    }));

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = (e.clientX - rect.left) / rect.width;
      pointer.y = (e.clientY - rect.top) / rect.height;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener("resize", resize);
    canvas.parentElement?.addEventListener("pointermove", onPointerMove);
    canvas.parentElement?.addEventListener("pointerleave", onPointerLeave);

    const fov = 360;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5 + (pointer.active ? (pointer.x - 0.5) * 48 : 0);
      const cy = height * 0.5 + (pointer.active ? (pointer.y - 0.5) * 32 : 0);

      const projected: { sx: number; sy: number; scale: number; alpha: number; r: number }[] = [];

      for (const n of nodes) {
        if (!reducedMotion) {
          n.x += n.vx;
          n.y += n.vy;
          n.z += n.vz;

          if (n.x < -width * 0.6 || n.x > width * 0.6) n.vx *= -1;
          if (n.y < -height * 0.6 || n.y > height * 0.6) n.vy *= -1;
          if (n.z < 70 || n.z > 520) n.vz *= -1;
        }

        const scale = fov / (fov + n.z);
        const sx = cx + n.x * scale;
        const sy = cy + n.y * scale;
        const alpha = Math.max(0.12, Math.min(0.75, 1 - n.z / 540));

        projected.push({ sx, sy, scale, alpha, r: n.r * scale });
      }

      // Draw volumetric connections
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i]!;
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j]!;
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const distSq = dx * dx + dy * dy;
          if (distSq < 19000) {
            const lineAlpha = (1 - distSq / 19000) * 0.22 * Math.min(a.alpha, b.alpha);
            ctx.strokeStyle = `rgba(${tint}, ${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      // Draw nodes with subtle glow
      for (const p of projected) {
        ctx.fillStyle = `rgba(${tint}, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      canvas.parentElement?.removeEventListener("pointermove", onPointerMove);
      canvas.parentElement?.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [density, tint]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    />
  );
}
