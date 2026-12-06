type AuthFailure = {
  status?: number;
  code?: string;
  message?: string | null;
};

function normalizeAuthErrorCode(code: string | null | undefined): string {
  return (code ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

export function authOAuthError(code: string | null | undefined): {
  title: string;
  message: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
} {
  const normalized = normalizeAuthErrorCode(code);

  if (
    normalized === "account_not_linked" ||
    normalized === "unable_to_link_account" ||
    normalized === "linking_not_allowed" ||
    normalized === "email_does_not_match" ||
    normalized === "linking_different_emails_not_allowed"
  ) {
    return {
      title: "Google account not linked yet",
      message:
        "An NEUROCART account already uses this email. Sign in with your password first, then open Settings → Security and click Connect Google. We only auto-link when the existing email is already verified and Google confirms the same verified address — this blocks account takeover.",
      primaryHref: "/sign-in",
      primaryLabel: "Sign in with password",
      secondaryHref: "/dashboard?page=Settings&section=security",
      secondaryLabel: "Open Settings → Security",
    };
  }

  if (normalized === "account_already_linked_to_different_user" || normalized === "social_account_already_linked") {
    return {
      title: "Google account already in use",
      message: "That Google identity is already connected to a different NEUROCART user. Sign in with the original account instead.",
      primaryHref: "/sign-in",
      primaryLabel: "Back to sign in",
    };
  }

  if (normalized === "signup_disabled" || normalized === "user_not_found") {
    return {
      title: "Unable to continue with Google",
      message: "Google sign-in could not create or find an account for this identity. Try signing in with email and password, or create an account first.",
      primaryHref: "/sign-up",
      primaryLabel: "Create an account",
      secondaryHref: "/sign-in",
      secondaryLabel: "Sign in",
    };
  }

  return {
    title: "Authentication interrupted",
    message: "Google sign-in did not finish. You can try again, or continue with email and password.",
    primaryHref: "/sign-in",
    primaryLabel: "Back to sign in",
    secondaryHref: "/",
    secondaryLabel: "Home",
  };
}

export function authFormError(mode: "signin" | "signup", error: AuthFailure | null | undefined): string {
  if (!error) return "Authentication failed. Please try again.";
  const code = error.code ?? "";
  const normalized = normalizeAuthErrorCode(code);
  const status = error.status;

  if (status === 422 || code === "USER_ALREADY_EXISTS" || code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
    return "An account with this email already exists. Sign in instead.";
  }
  if (
    normalized === "account_not_linked" ||
    normalized === "unable_to_link_account" ||
    /account not linked/i.test(error.message ?? "")
  ) {
    return authOAuthError("account_not_linked").message;
  }
  if (status === 403 || code === "INVALID_ORIGIN" || code === "INVALID_CALLBACK_URL") {
    return "This sign-in was blocked. Open the app from the same address you used to register (http://localhost:3000 or http://127.0.0.1:3000).";
  }
  if (status === 401 || code === "INVALID_EMAIL_OR_PASSWORD" || code === "FAILED_TO_CREATE_SESSION") {
    return mode === "signup"
      ? "Could not create this account. Try signing in instead."
      : "That email and password do not match an account on this server. Development accounts live in local Docker PostgreSQL, not the empty cloud database.";
  }
  return error.message?.trim() || "Authentication failed. Please try again.";
}