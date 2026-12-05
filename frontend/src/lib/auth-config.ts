import { getPasswordResetMode, isGoogleOAuthEnabled, isPasswordResetEnabled } from "@/lib/auth-capabilities";

export const googleOAuthEnabled = isGoogleOAuthEnabled();
export const passwordResetMode = getPasswordResetMode();
export const passwordResetEnabled = isPasswordResetEnabled();