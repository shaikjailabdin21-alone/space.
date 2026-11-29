import { AuthPage } from "@/features/authentication/auth-page";
import { RegisterForm } from "@/features/authentication/auth-forms";

export default function RegisterPage() {
  return <AuthPage title="Create your account" description="Start with your name, email, and a strong password."><RegisterForm /></AuthPage>;
}
