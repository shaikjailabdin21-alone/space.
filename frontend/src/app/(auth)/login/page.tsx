import { AuthPage } from "@/features/authentication/auth-page";
import { LoginForm } from "@/features/authentication/auth-forms";

export default function LoginPage() {
  return <AuthPage title="Welcome back" description="Sign in with your password and confirm with an email code."><LoginForm /></AuthPage>;
}
