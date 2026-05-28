import { AppFrame } from "@/components/app-frame";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <AppFrame title="Demo login" eyebrow="Authentication">
      <LoginForm />
    </AppFrame>
  );
}
