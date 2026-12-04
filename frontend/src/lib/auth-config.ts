import { isGoogleOAuthEnabled, isPasswordResetEnabled } from "@/lib/auth-capabilities";

export const googleOAuthEnabled = isGoogleOAuthEnabled();
export const passwordResetEnabled = isPasswordResetEnabled();