import { create } from "zustand";
import type { AuthUser } from "@/types/auth.types";
import { authService } from "@/services/auth.service";

type AuthState = {
  user: AuthUser | null;
  status: "unknown" | "authenticated" | "anonymous";
  setUser: (user: AuthUser | null) => void;
  restoreSession: () => Promise<AuthUser | null>;
};

let restoreInFlight: Promise<AuthUser | null> | null = null;

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  status: "unknown",
  setUser: (user) => set({ user, status: user ? "authenticated" : "anonymous" }),
  restoreSession: () => {
    const current = get();
    if (current.status !== "unknown") return Promise.resolve(current.user);
    if (!restoreInFlight) {
      restoreInFlight = authService.me()
        .then((user) => { set({ user, status: "authenticated" }); return user; })
        .catch(() => { set({ user: null, status: "anonymous" }); return null; })
        .finally(() => { restoreInFlight = null; });
    }
    return restoreInFlight;
  },
}));
