import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { z } from "zod";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authService } from "@/services/auth.service";
import { useAuthStore } from "@/stores/auth.store";

const emailSchema = z.string().trim().email().transform((value) => value.toLowerCase());
const strongPassword = z.string().min(12, "Use at least 12 characters.").max(128, "Password is too long.");
const registerSchema = z.object({ name: z.string().trim().min(2, "Enter your name.").max(100), email: emailSchema, password: strongPassword, confirmPassword: z.string().min(1, "Confirm your password.") }).refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match." });
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
type RegisterValues = z.infer<typeof registerSchema>;
type LoginValues = z.infer<typeof loginSchema>;

function FieldError({ children }: { children?: string }) { return children ? <span className="field-error">{children}</span> : null; }
function PasswordField({ id, label, register, error, autoComplete }: { id: string; label: string; register: UseFormRegisterReturn; error?: string; autoComplete: string }) {
  const [visible, setVisible] = useState(false);
  return <label className="auth-field" htmlFor={id}><span>{label}</span><span className="password-wrap"><input id={id} type={visible ? "text" : "password"} autoComplete={autoComplete} {...register} aria-invalid={Boolean(error)} /><button className="visibility-toggle" type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? "Hide" : "Show"}</button></span><FieldError>{error}</FieldError></label>;
}

export function RegisterForm() {
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);
  const [message, setMessage] = useState("");
  const form = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { name: "", email: "", password: "", confirmPassword: "" } });
  async function submit(values: RegisterValues) {
    setMessage("");
    try { const result = await authService.register(values); setUser(result.data.user); navigate("/dashboard", { replace: true }); }
    catch (error) { setMessage(authService.errorMessage(error)); }
  }
  return <form className="auth-form" onSubmit={form.handleSubmit(submit)} noValidate>
    <label className="auth-field" htmlFor="name"><span>Full name</span><input id="name" autoComplete="name" {...form.register("name")} aria-invalid={Boolean(form.formState.errors.name)} /><FieldError>{form.formState.errors.name?.message}</FieldError></label>
    <label className="auth-field" htmlFor="email"><span>Email</span><input id="email" type="email" autoComplete="email" {...form.register("email")} aria-invalid={Boolean(form.formState.errors.email)} /><FieldError>{form.formState.errors.email?.message}</FieldError></label>
    <PasswordField id="password" label="Password" register={form.register("password")} error={form.formState.errors.password?.message} autoComplete="new-password" />
    <PasswordField id="confirmPassword" label="Confirm password" register={form.register("confirmPassword")} error={form.formState.errors.confirmPassword?.message} autoComplete="new-password" />
    <FieldError>{message}</FieldError><button className="primary-button" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Creating account…" : "Create account"}</button>
    <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
  </form>;
}

export function LoginForm() {
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);
  const [message, setMessage] = useState("");
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  async function submit(values: LoginValues) {
    setMessage("");
    try { const result = await authService.login(values); setUser(result.data.user); navigate("/dashboard", { replace: true }); }
    catch (error) { setMessage(authService.errorMessage(error)); }
  }
  return <form className="auth-form" onSubmit={form.handleSubmit(submit)} noValidate>
    <label className="auth-field" htmlFor="email"><span>Email</span><input id="email" type="email" autoComplete="email" {...form.register("email")} aria-invalid={Boolean(form.formState.errors.email)} /><FieldError>{form.formState.errors.email?.message}</FieldError></label>
    <PasswordField id="password" label="Password" register={form.register("password")} error={form.formState.errors.password?.message} autoComplete="current-password" />
    <FieldError>{message}</FieldError><button className="primary-button" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Signing in…" : "Sign in"}</button>
    <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
  </form>;
}
