"use client";

// Loads public/demo.db into an in-memory SQLite database (sql.js / WebAssembly).
// Writes change only that in-memory copy, so a page refresh restores the
// pristine demo. Nothing is persisted.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type DependencyList, type ReactNode } from "react";
import type { Database } from "sql.js";
import { Logo } from "@/components/shell/Logo";
import { Button } from "@/components/ui/Button";

const DB_URL = "/demo.db";
const WASM_URL = "/sql-wasm.wasm";

// One database per page load, shared by every mount (also survives dev Strict Mode).
let dbPromise: Promise<Database> | null = null;

async function openDatabase(): Promise<Database> {
  const started = performance.now();
  const [{ default: initSqlJs }, response] = await Promise.all([import("sql.js"), fetch(DB_URL)]);
  if (!response.ok) throw new Error(`Could not fetch ${DB_URL} (HTTP ${response.status})`);
  const [SQL, buffer] = await Promise.all([initSqlJs({ locateFile: () => WASM_URL }), response.arrayBuffer()]);
  const db = new SQL.Database(new Uint8Array(buffer));
  db.run("PRAGMA foreign_keys = ON");
  performance.measure("demo-db-load", { start: started, end: performance.now() });
  return db;
}

function loadDatabase(): Promise<Database> {
  dbPromise ??= openDatabase().catch((err: unknown) => {
    dbPromise = null; // allow Retry
    throw err;
  });
  return dbPromise;
}

interface DemoDb {
  db: Database;
  /** Bumps after every write. `useQuery` depends on it. */
  version: number;
  /** Run one or more write statements, then refresh every query. */
  write: (fn: (db: Database) => void) => void;
}

const DemoDbContext = createContext<DemoDb | null>(null);

type LoadState = { status: "loading" } | { status: "ready"; db: Database } | { status: "error"; message: string };

/**
 * Wraps page content. Children render only once the database is ready, so
 * `useDemoDb()` and `useQuery()` never see a missing database.
 */
export function DemoDbProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadDatabase().then(
      (db) => {
        if (!cancelled) setState({ status: "ready", db });
      },
      (err: unknown) => {
        if (!cancelled) setState({ status: "error", message: err instanceof Error ? err.message : String(err) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const db = state.status === "ready" ? state.db : null;

  const write = useCallback(
    (fn: (db: Database) => void) => {
      if (!db) return;
      fn(db);
      setVersion((v) => v + 1);
    },
    [db],
  );

  const value = useMemo<DemoDb | null>(() => (db ? { db, version, write } : null), [db, version, write]);

  if (state.status === "error") {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-md rounded-xl border border-blush-deep bg-cream p-6 text-center shadow-card">
        <h1 className="text-2xl font-semibold text-wine">The demo data did not load</h1>
        <p className="mt-2 text-sm text-ink-soft">
          This demo runs a small database in your browser. Check your connection and try again.
        </p>
        <p className="mt-2 break-words text-xs text-ink-soft/80">{state.message}</p>
        <Button
          className="mt-5"
          onClick={() => {
            setState({ status: "loading" });
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!value) {
    return (
      <div role="status" aria-live="polite" className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <Logo variant="mark" className="motion-safe:animate-pulse" />
        <p className="text-sm text-ink-soft">Loading demo data…</p>
      </div>
    );
  }

  return <DemoDbContext.Provider value={value}>{children}</DemoDbContext.Provider>;
}

/** The open database, the write helper and the version counter. */
export function useDemoDb(): DemoDb {
  const ctx = useContext(DemoDbContext);
  if (!ctx) throw new Error("useDemoDb must be used inside <DemoDbProvider> (it wraps every page in the root layout).");
  return ctx;
}

/**
 * Run a query from src/lib/db/queries.ts and re-run it after any write.
 *
 *   const jobs = useQuery((db) => getJobs(db, { pm }), [pm]);
 *
 * `deps` lists the values the query reads (like useMemo). sql.js is
 * synchronous, so the result is available immediately: no loading state.
 */
export function useQuery<T>(query: (db: Database) => T, deps: DependencyList): T {
  const { db, version } = useDemoDb();
  // The caller supplies the dependency list, exactly as with useMemo, so it cannot be a literal here.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  return useMemo(() => query(db), [db, version, ...deps]);
}
