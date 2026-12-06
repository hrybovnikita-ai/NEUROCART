import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { getAccountLinkingOptions, getAuthErrorURL } from "@/lib/auth-account-linking";
import { deliverPasswordResetEmail } from "@/lib/auth-email";
import { isGoogleOAuthEnabled, isPasswordResetEnabled } from "@/lib/auth-capabilities";
import { getGoogleOAuthRedirectUri } from "@/lib/auth-oauth";
import { resolveBetterAuthBaseURL, resolveTrustedOrigins } from "@/lib/auth-origins";
import { prisma } from "./prisma";

const googleOAuthEnabled = isGoogleOAuthEnabled();
const passwordResetEnabled = isPasswordResetEnabled();
const googleRedirectUri = getGoogleOAuthRedirectUri();
const accountLinking = getAccountLinkingOptions();
const betterAuthBaseURL = resolveBetterAuthBaseURL();
const htmlEscape = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));

export const auth = betterAuth({
  appName: "NEUROCART",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: betterAuthBaseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  rateLimit: {
    enabled: process.env.NEUROCART_AUTH_INTEGRATION_TEST !== "1",
  },
  trustedOrigins: resolveTrustedOrigins,
  onAPIError: {
    errorURL: getAuthErrorURL(),
  },
  account: {
    accountLinking: {
      enabled: accountLinking.enabled,
      trustedProviders: [...accountLinking.trustedProviders],
      allowDifferentEmails: accountLinking.allowDifferentEmails,
      requireLocalEmailVerified: accountLinking.requireLocalEmailVerified,
      updateUserInfoOnLink: accountLinking.updateUserInfoOnLink,
    },
  },
  session: {
    // Persistent cross-device sessions stored in PostgreSQL via the Prisma adapter.
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 12,
    freshAge: 60 * 60 * 24,
    // Cookie cache would keep revoked sessions valid until maxAge — disable so
    // Settings session revoke / Sign Out take effect immediately across devices.
    cookieCache: {
      enabled: false,
    },
  },
  advanced: {
    useSecureCookies: betterAuthBaseURL.startsWith("https://"),
    defaultCookieAttributes: {
      sameSite: "lax",
      path: "/",
      httpOnly: true,
      secure: betterAuthBaseURL.startsWith("https://"),
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 60,
    ...(passwordResetEnabled
      ? {
          sendResetPassword: async ({ user, url }) => {
            await deliverPasswordResetEmail({
              to: user.email,
              subject: "Reset your NEUROCART password",
              html: `<p>Hello ${htmlEscape(user.name ?? "there")},</p><p><a href="${htmlEscape(url)}">Reset your password</a></p><p>If you did not request this, ignore this email.</p>`,
            });
          },
        }
      : {}),
  },
  socialProviders: googleOAuthEnabled
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          // Force account chooser so users can pick the matching verified Google email.
          prompt: "select_account",
          accessType: "offline",
          scope: ["openid", "email", "profile"],
          ...(googleRedirectUri ? { redirectURI: googleRedirectUri } : {}),
        },
      }
    : {},
  databaseHooks: {
    account: {
      create: {
        after: async (account) => {
          // Google Account rows are only created after Better Auth linking rules pass:
          // - new Google identity → new user, or
          // - explicit linkSocial() from a signed-in session with matching email, or
          // - implicit link when local emailVerified is already true.
          // Marking emailVerified here never auto-links cold Google sign-in to unverified passwords.
          if (account.providerId !== "google") return;
          await prisma.user.updateMany({
            where: { id: account.userId, emailVerified: false },
            data: { emailVerified: true },
          });
        },
      },
    },
  },
});
