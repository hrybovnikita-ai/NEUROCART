type ResetPasswordEmailPayload = {
  to: string;
  subject: string;
  html: string;
};

export async function deliverPasswordResetEmail(payload: ResetPasswordEmailPayload): Promise<void> {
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
    throw new Error("SMTP delivery is configured but not implemented in this build. Use RESEND_API_KEY and RESEND_FROM.");
  }

  throw new Error("Email delivery is not configured.");
}