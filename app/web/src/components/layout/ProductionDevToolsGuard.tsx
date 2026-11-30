"use client";

import { useEffect } from "react";
import { isDevMode } from "@/src/lib/app-env";

// NEXT_PUBLIC_APP_ENV is inlined at build time; "development" disables this guard.
const ACCESS_RESTRICTED_PATH = "/access-restricted";
const ACCESS_RESTRICTED_URL = `${ACCESS_RESTRICTED_PATH}?reason=devtools`;
const CONFIRMATION_DELAY_MS = 650;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;

  return Boolean(
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="textbox"]',
    ),
  );
}

function handleContextMenu(event: MouseEvent) {
  if (isEditableTarget(event.target)) return;
  event.preventDefault();
}

function isDevToolsShortcut(event: KeyboardEvent): boolean {
  if (event.key === "F12") return true;

  const key = event.key.toLowerCase();
  if (key !== "i" && key !== "j" && key !== "c") return false;

  const ctrlShift =
    event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey;
  const metaAlt =
    event.metaKey && event.altKey && !event.ctrlKey && !event.shiftKey;

  return ctrlShift || metaAlt;
}

function handleKeyDown(event: KeyboardEvent) {
  if (!isDevToolsShortcut(event)) return;
  event.preventDefault();
  event.stopPropagation();
}

export default function ProductionDevToolsGuard() {
  useEffect(() => {
    // The restriction page must stay visible even while DevTools is open.
    if (isDevMode() || window.location.pathname === ACCESS_RESTRICTED_PATH) {
      return;
    }

    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("keydown", handleKeyDown, true);

    let cancelled = false;
    let confirmationTimer: number | undefined;
    let redirectStarted = false;

    const onDevToolsClosed = () => {
      if (confirmationTimer === undefined) return;
      window.clearTimeout(confirmationTimer);
      confirmationTimer = undefined;
    };

    const onDevToolsDetected = () => {
      if (cancelled || redirectStarted || confirmationTimer !== undefined) {
        return;
      }

      confirmationTimer = window.setTimeout(() => {
        confirmationTimer = undefined;
        if (cancelled || redirectStarted) return;
        if (!disableDevtool?.isDevToolOpened()) return;

        redirectStarted = true;
        window.location.replace(ACCESS_RESTRICTED_URL);
      }, CONFIRMATION_DELAY_MS);
    };

    let disableDevtool: typeof import("disable-devtool").default | undefined;

    import("disable-devtool")
      .then(({ default: detector }) => {
        disableDevtool = detector;
        if (cancelled || detector.isRunning) return;

        detector({
          interval: 500,
          disableMenu: false,
          clearLog: false,
          // [1,3,4,5,6,7]: DefineId, DateToString, FuncToString, Debugger,
          // Performance, DebugLib. Size (2) is omitted to avoid resize false positives.
          detectors: [1, 3, 4, 5, 6, 7],
          ondevtoolopen: onDevToolsDetected,
          ondevtoolclose: onDevToolsClosed,
        });
      })
      .catch((error) => {
        console.warn("DevTools guard unavailable", error);
      });

    return () => {
      cancelled = true;
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      if (confirmationTimer !== undefined) {
        window.clearTimeout(confirmationTimer);
      }
    };
  }, []);

  return null;
}
