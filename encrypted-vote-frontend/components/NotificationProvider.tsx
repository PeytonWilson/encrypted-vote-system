"use client";

import type { ReactNode } from "react";
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

type NotificationVariant = "success" | "error" | "info";

export type NotifyInput = {
  title: string;
  message: string;
  variant?: NotificationVariant;
};

type NotificationState = {
  open: boolean;
  title: string;
  message: string;
  variant: NotificationVariant;
};

type NotificationContextValue = {
  notify: (input: NotifyInput) => void;
  close: () => void;
};

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined
);

function variantStyles(variant: NotificationVariant) {
  switch (variant) {
    case "success":
      return {
        badge: "bg-green-500/10 text-green-600 border-green-500/20",
        title: "text-green-700 dark:text-green-300",
        ring: "focus-visible:ring-green-500/30",
      };
    case "error":
      return {
        badge: "bg-red-500/10 text-red-600 border-red-500/20",
        title: "text-red-700 dark:text-red-300",
        ring: "focus-visible:ring-red-500/30",
      };
    case "info":
    default:
      return {
        badge: "bg-blue-500/10 text-blue-600 border-blue-500/20",
        title: "text-blue-700 dark:text-blue-300",
        ring: "focus-visible:ring-blue-500/30",
      };
  }
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<NotificationState>({
    open: false,
    title: "",
    message: "",
    variant: "info",
  });

  const close = useCallback(() => {
    setState((s) => ({ ...s, open: false }));
  }, []);

  const notify = useCallback((input: NotifyInput) => {
    setState({
      open: true,
      title: input.title,
      message: input.message,
      variant: input.variant ?? "info",
    });
  }, []);

  const value = useMemo(() => ({ notify, close }), [notify, close]);
  const styles = variantStyles(state.variant);

  return (
    <NotificationContext.Provider value={value}>
      {children}

      {state.open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Notification"
        >
          <button
            type="button"
            aria-label="Close notification"
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={close}
          />

          <div className="relative w-full max-w-md rounded-2xl border-2 border-border bg-card shadow-2xl">
            <div className="p-6">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${styles.badge}`}
                  >
                    {state.variant.toUpperCase()}
                  </span>
                  <h3 className={`text-lg font-bold ${styles.title}`}>
                    {state.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={close}
                  className={`h-9 w-9 rounded-xl border border-border bg-background hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 ${styles.ring}`}
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>

              <p className="text-muted-foreground leading-relaxed">{state.message}</p>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={close}
                  className={`px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30`}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotify() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotify must be used within NotificationProvider");
  }
  return ctx;
}


