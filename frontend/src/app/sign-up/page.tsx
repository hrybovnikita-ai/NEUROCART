import AuthPage from "@/components/auth/AuthPage";
import { googleOAuthEnabled } from "@/lib/auth-config";

export default function SignUpPage() {
  return (
    <AuthPage
      mode="signup"
      googleOAuthEnabled={googleOAuthEnabled}
    />
  );
}
