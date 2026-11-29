import type { ReactNode } from "react";
import { ProtectedRoute } from "@/features/authentication/protected-route";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute role="ADMIN">{children}</ProtectedRoute>;
}
