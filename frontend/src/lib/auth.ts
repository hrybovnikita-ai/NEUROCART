import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { deliverPasswordResetEmail } from "@/lib/auth-email";
import { isGoogleOAuthEnabled, isPasswordResetEnabled } from "@/lib/auth-capabilities";
import { prisma } from "./prisma";

const googleOAuthEnabled = isGoogleOAuthEnabled();
const passwordResetEnabled = isPasswordResetEnabled();

export const auth = betterAuth({
  appName: "NEUROCART",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    ...(passwordResetEnabled
      ? {
          sendResetPassword: async ({ user, url }) => {
            await deliverPasswordResetEmail({
              to: user.email,
              subject: "Reset your NEUROCART password",
              html: `<p>Hello ${user.name ?? "there"},</p><p><a href="${url}">Reset your password</a></p><p>If you did not request this, ignore this email.</p>`,
            });
          },
        }
      : {}),
  },
  socialProviders: googleOAuthEnabled ? {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  } : {},
});
