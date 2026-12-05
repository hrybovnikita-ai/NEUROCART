import { isProductionEnv } from "@/lib/auth-capabilities";

type ResetPasswordEmailPayload = {
  to: string;
  subject: string;
  html: string;
};

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return "***";
  const visible = local.length <= 2 ? "*" : `${local.slice(0, 2)}***`;
  return `${visible}@${domain}`;
}

export async function deliverPasswordResetEmail(payload: ResetPasswordEmailPayload): Promise<void> {
  if (process.env.PASSWORD_RESET_DELIVERY?.trim() === "file") {
    if (isProductionEnv()) {
      throw new Error("File-based password reset is development-only.");
    }
    if (process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview") {
      throw new Error("File-based password reset is disabled on Vercel.");
    }
    const { appendFile, mkdir } = await import("node:fs/promises");
    const { dirname, resolve } = await import("node:path");
    const target = resolve(process.cwd(), ".local", "password-resets.log");
    await mkdir(dirname(target), { recursive: true });
    const resetUrl = payload.html.match(/href="([^"]+)"/)?.[1] ?? null;
    await appendFile(
      target,
      `${JSON.stringify({
        at: new Date().toISOString(),
        to: maskEmail(payload.to),
        subject: payload.subject,
        resetUrl,
      })}\n`,
      "utf8",
    );
    return;
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (apiKey && from) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
      }),
    });
    if (!response.ok) {
      throw new Error("Password reset email could not be sent.");
    }
    return;
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD?.trim();
  const smtpFrom = process.env.SMTP_FROM?.trim();
  if (host && user && password && smtpFrom) {
    throw new Error("SMTP delivery is configured but not implemented in this build. Use RESEND_API_KEY and RESEND_FROM, or PASSWORD_RESET_DELIVERY=file in development.");
  }

  throw new Error("Email delivery is not configured.");
}