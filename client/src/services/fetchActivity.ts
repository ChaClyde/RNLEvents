import type { InternalAxiosRequestConfig } from "axios";

type TrackedConfig = InternalAxiosRequestConfig & {
  fetchRelease?: () => void;
};

let pending = 0;
const listeners = new Set<() => void>();

const notify = () => {
  listeners.forEach((listener) => listener());
};

const isBackgroundRequest = (config: InternalAxiosRequestConfig) => {
  const method = String(config.method ?? "get").toLowerCase();
  if (method !== "get") return true;
  if (config.responseType === "blob") return true;

  const url = String(config.url ?? "");
  return (
    url.includes("/notifications") ||
    url.includes("/messenger") ||
    url.includes("/auth/me") ||
    url.includes("/sanctum/")
  );
};

export const trackPageFetch = (config: TrackedConfig) => {
  if (isBackgroundRequest(config) || config.fetchRelease) {
    return;
  }

  pending += 1;
  notify();

  let released = false;
  config.fetchRelease = () => {
    if (released) return;
    released = true;
    pending = Math.max(0, pending - 1);
    notify();
  };
};

export const releasePageFetch = (config?: TrackedConfig) => {
  config?.fetchRelease?.();
};

export const subscribePageFetch = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const isPageFetching = () => pending > 0;
