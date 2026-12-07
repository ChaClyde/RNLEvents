import axios from "axios";

const configuredBackend = (() => {
  const value = String(import.meta.env.VITE_BACKEND_URL ?? "")
    .trim()
    .replace(/\/$/, "");

  if (!value) return "";

  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
})();

const configuredHost = (() => {
  if (!configuredBackend) return "";

  try {
    return new URL(configuredBackend).host;
  } catch {
    return "";
  }
})();

const pageHost = typeof window === "undefined" ? "" : window.location.host;

// On the deployed site the API lives on another host. Call /api and
// /sanctum on this site so the CSRF cookie stays first-party. The host
// proxies those paths to Laravel.
const backendOrigin =
  import.meta.env.PROD &&
  configuredHost !== "" &&
  pageHost !== "" &&
  configuredHost !== pageHost
    ? ""
    : configuredBackend;

const AxiosInstance = axios.create({
  baseURL: backendOrigin ? `${backendOrigin}/api` : "/api",
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let handlingUnauthorized = false;

export const setUnauthorizedHandler = (handler: UnauthorizedHandler | null) => {
  unauthorizedHandler = handler;
};

const isAuthHandshake = (url?: string) => {
  if (!url) {
    return false;
  }

  return (
    url.includes("/auth/login") ||
    url.includes("/auth/me") ||
    url.includes("/sanctum/csrf-cookie")
  );
};

AxiosInstance.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  } else if (config.data !== undefined && config.method !== "get") {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

AxiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url ?? "");

    if (status === 401 && !isAuthHandshake(url) && !handlingUnauthorized) {
      handlingUnauthorized = true;
      unauthorizedHandler?.();
      handlingUnauthorized = false;
    }

    if (status !== 401 && status !== 403 && status !== 422 && status !== 429) {
      console.error("Unexpected response error: ", error);
    }

    return Promise.reject(error);
  },
);

export const profilePhotoSrc = (
  url?: string | null,
  version?: string | null,
): string | null => {
  if (!url) return null;

  let path = url;
  try {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      path = new URL(url).pathname;
    }
  } catch {
    path = url;
  }

  const stamped = version
    ? `${path}${path.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`
    : path;

  return backendOrigin ? `${backendOrigin}${stamped}` : stamped;
};

export { backendOrigin };
export default AxiosInstance;
