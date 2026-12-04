import AuthPage from "@/components/auth/AuthPage";
import { googleOAuthEnabled } from "@/lib/auth-config";

export default function SignInPage() {
  return (
    <AuthPage
      mode="signin"
      googleOAuthEnabled={googleOAuthEnabled}
    />
  );
}
