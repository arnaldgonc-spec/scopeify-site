"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ConvexError } from "convex/values";

export type SaveState = "saved" | "pending" | "saving" | "offline" | "error";

const DEBOUNCE_MS = 800;
const RETRY_MS = 4000;

// Collects changed sections and saves them after a pause in typing. Network failures keep the
// changes queued and retry; validation errors (ConvexError) are shown and not retried.
export function useAutosave<P extends object>(save: (patch: P) => Promise<unknown>) {
  const pending = useRef<Partial<P>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const [state, setState] = useState<SaveState>("saved");
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const flushRef = useRef<() => Promise<void>>(async () => {});
  const later = (ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void flushRef.current();
    }, ms);
  };

  const flush = useCallback(async () => {
    if (inFlight.current || Object.keys(pending.current).length === 0) return;
    const patch = pending.current;
    pending.current = {};
    inFlight.current = true;
    setState("saving");
    let retry = true;
    try {
      await save(patch as P);
      setErrorCode(null);
      setState(Object.keys(pending.current).length ? "pending" : "saved");
    } catch (err) {
      pending.current = { ...patch, ...pending.current };
      if (err instanceof ConvexError) {
        setErrorCode(String(err.data));
        retry = false; // wait for the next edit
        setState("error");
      } else {
        console.error(err);
        setState("offline");
        later(RETRY_MS);
      }
    } finally {
      inFlight.current = false;
    }
    if (retry && Object.keys(pending.current).length && !timer.current) later(DEBOUNCE_MS);
  }, [save]);
  flushRef.current = flush;

  const queue = useCallback(
    (changes: Partial<P>) => {
      pending.current = { ...pending.current, ...changes };
      setState("pending");
      later(DEBOUNCE_MS);
    },
    [flush],
  );

  // Warn before leaving with unsaved changes, and save straight away when the tab is hidden.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (Object.keys(pending.current).length || inFlight.current) e.preventDefault();
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [flush]);

  return { queue, state, errorCode };
}
