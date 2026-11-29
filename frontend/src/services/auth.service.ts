import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiErrorBody, AuthUser } from "@/types/auth.types";

type RetryConfig = InternalAxiosRequestConfig & { _authRetried?: boolean };
type ApiResponse<T> = { data: T; message?: string };

const apiBaseUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:4000/api" : undefined);
if (!apiBaseUrl) throw new Error("VITE_API_URL must be set to the deployed API URL when building for production.");

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  timeout: 30_000,
  headers: { "Content-Type": "application/json" },
});

let refreshInFlight: Promise<void> | null = null;
apiClient.interceptors.response.use((response) => response, async (error: AxiosError<ApiErrorBody>) => {
  const request = error.config as RetryConfig | undefined;
  const path = request?.url ?? "";
  const authFlowRequest = /\/auth\/(login|register)/.test(path);
  if (error.response?.status !== 401 || !request || request._authRetried || authFlowRequest || path.includes("/auth/refresh-token")) {
    return Promise.reject(error);
  }
  request._authRetried = true;
  try {
    refreshInFlight ??= apiClient.post("/auth/refresh").then(() => undefined).finally(() => { refreshInFlight = null; });
    await refreshInFlight;
    return await apiClient.request(request);
  } catch {
    return Promise.reject(error);
  }
});

export const authService = {
  async register(input: { name: string; email: string; password: string; confirmPassword: string }) {
    return (await apiClient.post<ApiResponse<{ user: AuthUser }>>("/auth/register", input)).data;
  },
  async login(input: { email: string; password: string }) {
    return (await apiClient.post<ApiResponse<{ user: AuthUser }>>("/auth/login", input)).data;
  },
  async logout() {
    return apiClient.post("/auth/logout");
  },
  async me() {
    return (await apiClient.get<ApiResponse<{ user: AuthUser }>>("/auth/me")).data.data.user;
  },
  async updateProfile(name: string) {
    return (await apiClient.patch<ApiResponse<{ user: AuthUser }>>("/auth/me", { name })).data.data.user;
  },
  errorMessage(error: unknown) {
    if (axios.isAxiosError<ApiErrorBody>(error)) return error.response?.data?.error?.message ?? "The request could not be completed. Try again.";
    return "The request could not be completed. Try again.";
  },
};
