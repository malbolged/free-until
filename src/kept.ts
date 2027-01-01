import { useEffect } from "react";
import type { Board } from "./Results";

const KEY = "free-until-board";

/** Lets the page open without a connection. Without this, everything else still works. */
export function keepPages() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || window.top !== window) return;
  addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => null));
}

/** The receipts from the server, or the last ones this device saw when there is no connection. */
export function useKept(board: Board | undefined): Board | undefined {
  useEffect(() => {
    if (!board) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(board));
    } catch {
      // Storage is full or blocked. Then there is nothing to show without a connection.
    }
  }, [board]);
  if (board || navigator.onLine) return board;
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "null") as Board | null) ?? undefined;
  } catch {
    return undefined;
  }
}
