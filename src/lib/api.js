"use client";

import axios from "axios";

// In Next.js the API lives on the same origin, so a relative baseURL is safe
// on both server and client, and works behind the Kubernetes ingress that
// routes /api/* to this same process. Falls back to the public base URL if
// axios ever runs in a context that requires an absolute URL (SSR).
const BACKEND_URL =
  process.env.NEXT_PUBLIC_BASE_URL ||
  (typeof window !== "undefined" ? window.location.origin : "");
export const API = `${BACKEND_URL}/api`;

export const apiClient = axios.create({
  baseURL: API,
});

apiClient.interceptors.request.use((config) => {
  const token = typeof window !== "undefined" ? localStorage.getItem("anna_admin_token") : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global 401 handler — clears stale token, notifies the user, and bounces
// them back to /admin/login. This kicks in when a JWT expires (24 h TTL)
// or when JWT_SECRET has been rotated server-side and the browser still
// holds a token signed with the old secret.
apiClient.interceptors.response.use(
  (r) => r,
  (err) => {
    try {
      const status = err?.response?.status;
      const url = err?.config?.url || "";
      // Only react on admin endpoints — don't kick users out on a public
      // /api/blog/preview 401.
      if (status === 401 && typeof window !== "undefined" && /\/(admin|auth\/me)/.test(url)) {
        localStorage.removeItem("anna_admin_token");
        if (!window.location.pathname.startsWith("/admin/login")) {
          // Toast is best-effort; sonner may not be mounted on every page.
          try {
            // Lazy require so this file stays SSR-safe.
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const { toast } = require("sonner");
            toast.error("Session expired — please sign in again.");
          } catch { /* toast optional */ }
          const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `/admin/login?returnTo=${returnTo}`;
        }
      }
    } catch { /* never throw from an interceptor */ }
    return Promise.reject(err);
  }
);

export function formatApiErrorDetail(detail) {
  if (detail == null) return "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e)))
      .filter(Boolean)
      .join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}
