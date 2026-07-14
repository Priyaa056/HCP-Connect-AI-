import axios, { AxiosError } from "axios";

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:8000/api/v1";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

export function isNetworkError(err: unknown): boolean {
  if (!(err instanceof AxiosError)) return false;
  return !err.response || err.code === "ECONNABORTED" || err.code === "ERR_NETWORK";
}

export async function withFallback<T>(fn: () => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isNetworkError(err)) {
      // eslint-disable-next-line no-console
      console.warn("[api] backend unavailable, using mock data");
      return await fallback();
    }
    throw err;
  }
}
