import AuthPage from "@/components/auth/AuthPage";
import { googleOAuthEnabled, passwordResetEnabled, passwordResetMode } from "@/lib/auth-config";

export default function SignInPage() {
  return (
    <AuthPage
      mode="signin"
      googleOAuthEnabled={googleOAuthEnabled}
      passwordResetEnabled={passwordResetEnabled}
      passwordResetMode={passwordResetMode}
    />
  );
}
