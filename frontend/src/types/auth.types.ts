export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  avatar: string;
};

export type ApiErrorBody = { error?: { code?: string; message?: string } };
