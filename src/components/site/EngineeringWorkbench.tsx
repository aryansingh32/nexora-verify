import { useEffect, useRef, useState } from "react";
import { Check, Copy, Play, Terminal } from "lucide-react";

interface WorkbenchTab {
  id: string;
  filename: string;
  summary: string;
  lines: string[];
  checks: string[];
}

const TABS: WorkbenchTab[] = [
  {
    id: "platform",
    filename: "platform.ts",
    summary: "Role-safe domain APIs with strict TypeScript contracts",
    lines: [
      "export async function provisionTenant(org: TenantSpec) {",
      "  const schema = await migrateIsolatedSchema(org.slug);",
      "  const audit = createAuditStream({ actor: org.ownerId });",
      "  return { status: 'ready', sla: '99.95%', schema, audit };",
      "}",
    ],
    checks: [
      "✓ schema.migrate: zero-downtime lock verified",
      "✓ auth.rbac: least-privilege policies active",
      "✓ api.contracts: 42/42 integration tests green",
    ],
  },
  {
    id: "automation",
    filename: "workflow.py",
    summary: "Deterministic workflow orchestration with human escalation",
    lines: [
      "def reconcile_dispatch(batch: list[InvoiceRecord]):",
      "    matched, flagged = split_by_confidence(batch, min_score=0.98)",
      "    ledger.commit_batch(matched)",
      "    if flagged: queue.route_to_operator(flagged, sla_mins=15)",
      "    return {'auto_cleared': len(matched), 'reviewed': len(flagged)}",
    ],
    checks: [
      "✓ ocr.extract: 1,420 documents parsed (18ms avg)",
      "✓ ledger.sync: idempotency keys enforced",
      "✓ audit.trail: immutable log sealed",
    ],
  },
  {
    id: "cloud",
    filename: "infra.tf",
    summary: "Reproducible infrastructure as code with automated rollbacks",
    lines: [
      "module \"edge_cluster\" {",
      "  source          = \"./modules/compute-edge\"",
      "  region          = \"ap-south-1\"",
      "  zero_downtime   = true",
      "  observability   = { traces = true, alerts = \"pager\" }",
      "}",
    ],
    checks: [
      "✓ tf.plan: 0 destructive drifts detected",
      "✓ canary.probe: p95 latency 38ms (< 80ms budget)",
      "✓ backup.snapshot: encrypted cross-region ready",
    ],
  },
  {
    id: "startup",
    filename: "startup.md",
    summary: "Architecture guidance, team training & launch execution",
    lines: [
      "# Venture Launch Blueprint",
      "- Week 1–2: Scope MVP, trim non-core build, lock schema",
      "- Week 3–6: Ship core customer flow with automated CI",
      "- Ongoing : Train internal operators + 1:1 founder advisory",
    ],
    checks: [
      "✓ roadmap.audit: 40% scope risk eliminated pre-build",
      "✓ team.training: 4 hands-on operator sessions scheduled",
      "✓ support.desk: founder engineering channel active",
    ],
  },
];

export function EngineeringWorkbench() {
  const [activeId, setActiveId] = useState<string>(TABS[0]!.id);
  const [copied, setCopied] = useState(false);
  const [runStep, setRunStep] = useState<number>(3);
  const [isRunning, setIsRunning] = useState(false);
  const [indicatorReady, setIndicatorReady] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number>(0);

  const activeTab = TABS.find((t) => t.id === activeId) ?? TABS[0]!;

  // Smooth GPU sliding pill indicator (Linear/Stripe style), synced with font load & resize
  useEffect(() => {
    const syncIndicator = () => {
      const activeEl = tabRefs.current[activeId];
      const indicator = indicatorRef.current;
      if (!activeEl || !indicator) return;
      indicator.style.transform = `translate3d(${activeEl.offsetLeft}px, ${activeEl.offsetTop}px, 0)`;
      indicator.style.width = `${activeEl.offsetWidth}px`;
      indicator.style.height = `${activeEl.offsetHeight}px`;
      setIndicatorReady(true);
    };

    syncIndicator();
    document.fonts?.ready.then(syncIndicator);
    window.addEventListener("resize", syncIndicator);
    return () => window.removeEventListener("resize", syncIndicator);
  }, [activeId]);

  useEffect(() => {
    if (!isRunning) return;
    setRunStep(0);
    const t1 = setTimeout(() => setRunStep(1), 160);
    const t2 = setTimeout(() => setRunStep(2), 340);
    const t3 = setTimeout(() => {
      setRunStep(3);
      setIsRunning(false);
    }, 520);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isRunning, activeId]);

  // Direct DOM GPU transform with zero React state updates (60/120fps)
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.transform = `perspective(1100px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 3.5).toFixed(2)}deg)`;
    });
  };

  const resetTilt = () => {
    const el = cardRef.current;
    if (!el) return;
    cancelAnimationFrame(rafRef.current);
    el.style.transform = "perspective(1100px) rotateX(0deg) rotateY(0deg)";
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeTab.lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="relative"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
    >
      <div
        ref={cardRef}
        className="lab-workbench relative overflow-hidden transition-transform duration-300 ease-out"
      >
        {/* Window Chrome + Sliding Pill Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3.5 py-2.5 sm:px-4">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-rose-400" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-amber-400" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span className="ml-2 hidden font-mono text-xs font-medium text-muted-foreground sm:inline">
              nexora-core
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Engineering modules"
            className="relative flex flex-wrap items-center gap-1 py-0.5"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 rounded-md bg-primary transition-[transform,width,height] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            />
            {TABS.map((tab) => {
              const selected = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabRefs.current[tab.id] = node;
                  }}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveId(tab.id);
                    setIsRunning(true);
                  }}
                  className={`relative z-10 shrink-0 rounded-md px-2.5 py-1 font-mono text-xs transition-colors duration-200 ${
                    selected
                      ? `font-semibold text-primary-foreground ${indicatorReady ? "" : "bg-primary"}`
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.filename}
                </button>
              );
            })}
          </div>
        </div>

        {/* Code Viewport */}
        <div className="p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">{activeTab.summary}</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy snippet"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground transition-colors hover:bg-secondary"
              >
                {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRunning(true)}
                aria-label="Run pipeline check"
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary/10 px-2.5 font-mono text-xs font-semibold text-primary ring-1 ring-primary/25 transition-colors hover:bg-primary/15"
              >
                <Play className="size-3" />
                <span>Verify</span>
              </button>
            </div>
          </div>

          <pre className="overflow-x-auto rounded-lg border border-border bg-surface p-3.5 font-mono text-xs leading-6 text-slate-800 sm:p-4">
            <code key={activeTab.id}>
              {activeTab.lines.map((line, idx) => (
                <div
                  key={`${activeTab.id}-${idx}`}
                  className="code-line-enter flex gap-4"
                  style={{ "--line-idx": idx } as React.CSSProperties}
                >
                  <span className="select-none tabular-nums text-slate-600">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="whitespace-pre">{line}</span>
                </div>
              ))}
            </code>
          </pre>

          {/* Flattened Execution Telemetry */}
          <div className="mt-4 border-t border-border pt-3.5">
            <div className="flex items-center justify-between pb-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-muted-foreground">
                <Terminal className="size-3.5 text-primary" aria-hidden="true" />
                pipeline.verify
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700">
                <span className="relative flex size-2" aria-hidden="true">
                  {isRunning && (
                    <span className="pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-500" />
                  )}
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-600" />
                </span>
                {isRunning ? "running" : "passing"}
              </span>
            </div>
            <ul className="space-y-1.5 font-mono text-xs leading-relaxed">
              {activeTab.checks.map((check, i) => (
                <li
                  key={check}
                  className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    i < runStep
                      ? "translate-x-0 text-emerald-800 opacity-100"
                      : "translate-x-2 text-muted-foreground opacity-45"
                  }`}
                >
                  {check}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
