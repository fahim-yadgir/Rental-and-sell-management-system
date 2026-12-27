import { useState } from "react";
import { sendOtp, isGmail } from "../../data/otp";

export default function OtpField({ email, value, onChange, request }) {
  const [note, setNote] = useState("");

  // With `request` the server emails the code; without it this is demo mode
  const send = async () => {
    if (!request) {
      setNote(isGmail(email) ? `Demo mode, no email is sent. Your code is ${sendOtp(email)}` : "Enter a Gmail address first.");
      return;
    }
    if (!email.trim()) return setNote("Enter your email first.");
    try {
      await request(email);
      setNote("If this is a staff account, a code has been emailed.");
    } catch (error) {
      setNote(error.message);
    }
  };

  return (
    <div className="mb-[19px] flex flex-col gap-2 text-[11px]">
      <label htmlFor="login-otp" className="font-bold text-[#454545]">One-time code (OTP)</label>
      <div className="flex gap-2">
        <input id="login-otp" inputMode="numeric" maxLength={6} required autoComplete="one-time-code" placeholder="6-digit code"
          value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
          className="h-[46px] w-full rounded-md border border-sand-border bg-white px-3 text-sm" />
        <button type="button" className="shrink-0 rounded-md border border-brass px-3 font-bold text-brass"
          onClick={send}>
          Send OTP
        </button>
      </div>
      {note && <p role="status" className="text-[#666]">{note}</p>}
    </div>
  );
}