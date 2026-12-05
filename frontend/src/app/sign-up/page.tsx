import AuthPage from "@/components/auth/AuthPage";
import { googleOAuthEnabled, passwordResetEnabled, passwordResetMode } from "@/lib/auth-config";

export default function SignUpPage() {
  return (
    <AuthPage
      mode="signup"
      googleOAuthEnabled={googleOAuthEnabled}
      passwordResetEnabled={passwordResetEnabled}
      passwordResetMode={passwordResetMode}
    />
  );
}
