import { Link } from "react-router-dom";

export default function LegalLinks({ agree = false }) {
  const link = "font-semibold underline";
  return (
    <p className="my-3 text-center text-[11px] text-slate-500">
      {agree && "By creating an account, you agree to the "}
      <Link to="/terms" target="_blank" className={link}>Terms</Link>
      {agree ? " and " : " · "}
      <Link to="/privacy" target="_blank" className={link}>Privacy Policy</Link>
      {agree && "."}
    </p>
  );
}