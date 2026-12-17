import { useEffect, useRef, type ReactNode } from "react";

interface RevealGroupProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Staggered GPU-composited child reveal via WAAPI (transform + opacity only).
 * Default DOM stays visible for resilient SSR and instant paint.
 */
export function RevealGroup({ children, className = "", delay = 0 }: RevealGroupProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let played = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !played) {
          played = true;
          const items = Array.from(el.children) as HTMLElement[];
          items.forEach((child, index) => {
            child.animate(
              [
                { opacity: 0.35, transform: "translate3d(0, 16px, 0) scale(0.985)" },
                { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
              ],
              {
                duration: 460,
                delay: delay + Math.min(index * 45, 260),
                easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                fill: "both",
              },
            );
          });
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -20px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
