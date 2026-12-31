import { AppError } from "../utils/http.js";

export async function sendOtpEmail(env, to, code, purpose) {
  // Local development: the code is always printed. It is never printed on the live site
  const dev = env.APP_ENV === "development";
  if (dev) console.log(`[dev only] ${purpose} code for ${to}: ${code}`);
  if (!env.BREVO_API_KEY) {
    if (!dev) throw new AppError(503, "EMAIL_UNAVAILABLE", "Email is not configured.");
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { name: "SaudaShift", email: env.MAIL_FROM },
      to: [{ email: to }],
      subject: "Your SaudaShift code",
      textContent: `Your code is ${code}. It expires in 10 minutes. Do not share it.`,
    }),
  });
  if (!res.ok) throw new Error(`Brevo returned ${res.status}`);
}