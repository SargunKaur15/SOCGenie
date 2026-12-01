import { useEffect, useRef, useState } from "react";
import { healthApi, detectionsApi, DEMO_MODE } from "../lib/api";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * Runs the real start-up checks and reports their real outcomes.
 *
 * HONESTY CONTRACT — every entry reflects something actually observable:
 *  - Interface / Session are true because the app mounted and auth state is set.
 *  - API connection is "Connected" only if /api/health actually answered.
 *  - Database and ML Engine are reported from that health response. SOCGenie
 *    keeps alerts and incidents in the browser session (no database), and the
 *    Python ML service may not be running or hosted; both are shown as
 *    "info" (amber) with a plain description rather than as successes.
 *  - Detection configuration issues a genuine call and reports the real count.
 *
 * Status "info" means "not available, and the app works without it".
 */

export type CheckStatus = "pending" | "running" | "ok" | "info";

export interface InitCheck {
  id: string;
  label: string;
  status: CheckStatus;
  /** Real outcome detail, filled once the check resolves. */
  detail?: string;
}

const INITIAL: InitCheck[] = [
  { id: "interface", label: "Interface", status: "pending" },
  { id: "session", label: "Session", status: "pending" },
  { id: "api", label: "API connection", status: "pending" },
  { id: "database", label: "Database", status: "pending" },
  { id: "detection", label: "Detection configuration", status: "pending" },
  { id: "ml", label: "ML Engine", status: "pending" },
];

/** Minimum gap between steps so the sequence is legible, not an artificial wait.
 *  A check that resolves slower than this simply takes as long as it takes. */
const STEP_PACING_MS = 260;
const REDUCED_PACING_MS = 40;

export function useInitializationChecks() {
  const [checks, setChecks] = useState<InitCheck[]>(INITIAL);
  const [complete, setComplete] = useState(false);
  const reduced = usePrefersReducedMotion();
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    const pacing = reduced ? REDUCED_PACING_MS : STEP_PACING_MS;

    const update = (id: string, patch: Partial<InitCheck>) => {
      if (cancelled.current) return;
      setChecks((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    };

    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    /** Runs a check no faster than the pacing floor, but never slower than the work itself. */
    async function step<T>(id: string, work: () => Promise<T> | T): Promise<T | undefined> {
      if (cancelled.current) return undefined;
      update(id, { status: "running" });
      const [result] = await Promise.all([
        Promise.resolve()
          .then(work)
          .catch(() => undefined),
        wait(pacing),
      ]);
      return result as T | undefined;
    }

    (async () => {
      // 1. Interface — true by construction: this code is running.
      await step("interface", () => true);
      update("interface", { status: "ok", detail: "Rendered" });

      // 2. Session — client-side auth state established (Phase 2 replaces with JWT).
      await step("session", () => true);
      update("session", { status: "ok", detail: DEMO_MODE ? "Local session" : "Authenticated" });

      // 3. API — a genuine request; "Connected" is claimed only if the backend answered.
      const reachable = await step("api", () => healthApi.probe());
      const health = reachable ? await healthApi.get() : undefined;
      update("api", reachable
        ? { status: "ok", detail: "Connected" }
        : { status: "info", detail: "Unreachable · demo data only" });

      // 4. Database — reported from the backend, never assumed. SOCGenie keeps
      // alerts and incidents in the browser session, so "connected" is only
      // shown if a backend genuinely says so.
      await step("database", () => true);
      update("database", {
        status: health?.db === "connected" ? "ok" : "info",
        detail: health?.db === "connected" ? "Connected" : "Not configured · demo data",
      });

      // 5. Detection configuration — a genuine call; the count is the real length.
      const rules = await step("detection", () => detectionsApi.list());
      update("detection", {
        status: rules && rules.length > 0 ? "ok" : "info",
        detail:
          rules && rules.length > 0
            ? `${rules.length} rules · ${rules.filter((r) => r.enabled).length} enabled`
            : "No rules available",
      });

      // 6. ML Engine — the real loaded state. Unavailable is reported as
      // unavailable; rule-based detection continues to work without it.
      await step("ml", () => true);
      update("ml", {
        status: health?.ml_engine.loaded ? "ok" : "info",
        detail: health?.ml_engine.loaded
          ? `Loaded v${health.ml_engine.version}`
          : "Unavailable · rules active",
      });

      if (!cancelled.current) setComplete(true);
    })();

    return () => {
      cancelled.current = true;
    };
  }, [reduced]);

  return { checks, complete };
}
