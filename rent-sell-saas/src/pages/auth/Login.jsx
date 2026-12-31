import LegalLinks from "../../components/ui/LegalLinks";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  Store,
  ShieldCheck,
  Users,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";

const roles = [
  {
    value: "owner",
    label: "Shop Owner",
    description: "Manage your business",
    icon: Store,
  },
  {
    value: "staff",
    label: "Staff",
    description: "Staff login",
    icon: Users,
  },
  {
    value: "super-admin",
    label: "Super Admin",
    description: "Manage the platform",
    icon: ShieldCheck,
  },
];

const inputWrapper =
  "flex h-[45px] items-center gap-[11px] rounded-md border border-[#e5e2dc] bg-white px-[13px] text-[#929292] transition duration-200 focus-within:border-brass focus-within:shadow-[0_0_0_3px_rgba(154,107,38,0.08)]";

const inputField =
  "h-full w-full min-w-0 flex-1 border-0 bg-transparent text-xs text-steel outline-none placeholder:text-[#aaa]";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [role, setRole] = useState("owner");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [codeStep, setCodeStep] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    if (!email.trim() || (role === "super-admin" && !password)) {
      setError(role === "super-admin" ? "Please enter your email and password." : "Please enter your email.");
      return;
    }

    setLoading(true);

    try {
      const result = await login({
        email: email.trim(),
        password,
        role,
        phone,
        code: codeStep ? code : undefined,
        register: creating && role === "owner" ? { name, shopName } : undefined,
      });

      if (!result.success) {
        setError(result.message || "Login failed.");
        return;
      }

      if (result.needsCode) {
        setCodeStep(true);
        return;
      }

      const defaultPath =
        role === "super-admin" ? "/super-admin" : "/dashboard";

      const requestedPath = location.state?.from?.pathname;

      navigate(requestedPath || defaultPath, {
        replace: true,
      });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-sand min-[701px]:grid-cols-2">
      {/* BRANDING SIDE */}
      <div className="relative hidden min-h-screen items-center overflow-hidden bg-steel p-[35px] text-white before:absolute before:-right-[180px] before:-bottom-[180px] before:size-[480px] before:rounded-full before:border before:border-gold/20 after:absolute after:-right-[110px] after:-bottom-[110px] after:size-[340px] after:rounded-full after:border after:border-gold/20 min-[701px]:flex min-[951px]:p-[65px]">
        <div className="relative z-[2] max-w-[510px]">
          <div className="mb-[45px] grid size-[54px] place-items-center rounded-xl bg-brass text-[32px] font-extrabold text-white">
            R
          </div>

          <p className="mb-5 text-[10px] font-bold tracking-[2px] text-gold">
            BUSINESS MANAGEMENT PLATFORM
          </p>

          <h1 className="font-display text-[clamp(30px,3.4vw,48px)] leading-[1.3] font-extrabold tracking-[-1.5px]">
            Manage your business.
            <br />
            Simplify every transaction.
          </h1>

          <p className="mt-[22px] max-w-[400px] text-sm leading-[1.8] text-[#b8b9b8]">
            One platform to manage products, sales, rentals,
            purchases, customers and payments.
          </p>

          <div className="mt-[45px] flex flex-col gap-5">
            <div className="flex items-center gap-[13px] text-[13px] text-[#e0dfdb]">
              <ShieldCheck size={18} className="text-gold" />
              <span>Role-based access</span>
            </div>

            <div className="flex items-center gap-[13px] text-[13px] text-[#e0dfdb]">
              <Store size={18} className="text-gold" />
              <span>Sales and rental management</span>
            </div>

            <div className="flex items-center gap-[13px] text-[13px] text-[#e0dfdb]">
              <Users size={18} className="text-gold" />
              <span>Centralised business operations</span>
            </div>
          </div>
        </div>

        <span className="absolute bottom-7 left-[35px] text-[9px] tracking-[1.5px] text-[#777b7c] min-[951px]:left-[65px]">
          RENT & SELL MANAGEMENT SYSTEM
        </span>
      </div>

      {/* FORM SIDE */}
      <div className="flex min-h-screen items-center justify-center px-[22px] py-[35px] min-[701px]:py-[30px] min-[951px]:px-[35px] min-[951px]:py-[45px]">
        <div className="w-full max-w-[440px]">
          <div className="mb-[35px] flex items-center gap-2.5 text-lg font-extrabold min-[701px]:hidden">
            <div className="grid size-[38px] place-items-center rounded-xl bg-brass text-[23px] font-extrabold text-white">
              R
            </div>
            <span>Rent & Sell</span>
          </div>

          <div className="mb-7">
            <span className="text-[10px] font-extrabold tracking-[1.5px] text-brass">
              WELCOME BACK
            </span>
            <h2 className="mt-2.5 font-display text-2xl font-extrabold tracking-[-0.7px] text-steel min-[701px]:text-[27px]">
              Sign in to your account
            </h2>
            <p className="mt-[9px] text-xs text-[#888]">
              Enter your details to access your workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="text-[11px] font-bold text-[#454545]">
                Select your account type
              </label>
            </div>

            <div className="mb-[25px] grid grid-cols-3 gap-[5px] min-[381px]:gap-[9px]">
              {roles.map((item) => {
                const Icon = item.icon;
                const selected = role === item.value;

                return (
                  <button
                    type="button"
                    key={item.value}
                    className={`flex min-h-[100px] min-w-0 cursor-pointer flex-col items-center justify-center gap-[7px] rounded-[7px] px-[5px] py-[13px] transition duration-200 ${
                      selected
                        ? "border-[1.5px] border-brass bg-sand-light text-steel"
                        : "border border-sand-border bg-white text-[#555] hover:border-brass"
                    }`}
                    onClick={() => {
                      // Staff have their own login page
                      if (item.value === "staff") {
                        navigate("/staff-login");
                        return;
                      }
                      setRole(item.value);
                      setCodeStep(false);
                      setCreating(false);
                      setError("");
                      setError("");
                    }}
                  >
                    <Icon
                      size={20}
                      className={selected ? "text-brass" : "text-[#858585]"}
                    />

                    <strong className="text-[9px] font-bold min-[381px]:text-[10px]">
                      {item.label}
                    </strong>

                    <span className="text-center text-[7px] text-[#999] min-[381px]:text-[8px]">
                      {item.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mb-[19px] flex flex-col gap-2">
              <label
                htmlFor="login-email"
                className="text-[11px] font-bold text-[#454545]"
              >
                Email address
              </label>

              <div className={inputWrapper}>
                <Mail size={18} />

                <input
                  id="login-email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  required
                  className={inputField}
                />
              </div>
            </div>

            {creating && role === "owner" && (
              <div className="mb-[19px] flex flex-col gap-2">
                <label htmlFor="login-phone" className="text-[11px] font-bold text-[#454545]">
                  Mobile number (used in WhatsApp messages)
                </label>

                <div className={inputWrapper}>
                  <input
                    id="login-phone"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.replace(/\D/g, ""))}
                    autoComplete="tel"
                    required
                    className={inputField}
                  />
                </div>
              </div>
            )}

            {creating && role === "owner" && (
              <>
                <div className="mb-[19px] flex flex-col gap-2">
                  <label htmlFor="reg-name" className="text-[11px] font-bold text-[#454545]">Your name</label>
                  <input id="reg-name" className="h-[45px] rounded-md border border-[#e5e2dc] bg-white px-[13px] text-xs" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="mb-[19px] flex flex-col gap-2">
                  <label htmlFor="reg-shop" className="text-[11px] font-bold text-[#454545]">Shop name</label>
                  <input id="reg-shop" className="h-[45px] rounded-md border border-[#e5e2dc] bg-white px-[13px] text-xs" required minLength={2} value={shopName} onChange={(e) => setShopName(e.target.value)} />
                </div>
              </>
            )}

            {codeStep && (
                <div className="mb-[19px] flex flex-col gap-2">
                  <label htmlFor="login-code" className="text-[11px] font-bold text-[#454545]">Code from your email</label>
                  <input id="login-code" className="h-[45px] rounded-md border border-[#e5e2dc] bg-white px-[13px] text-xs" inputMode="numeric" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
                </div>
            )}

            {role === "super-admin" && (
            <div className="mb-[19px] flex flex-col gap-2">
              <label
                htmlFor="login-password"
                className="text-[11px] font-bold text-[#454545]"
              >
                Password
              </label>

              <div className={inputWrapper}>
                <LockKeyhole size={18} />

                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  className={inputField}
                />

                <button
                  type="button"
                  className="grid cursor-pointer place-items-center border-0 bg-transparent text-[#858585]"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>
            )}

            {error && (
              <div className="mb-[15px] rounded-[5px] border border-[#efcaca] bg-[#fff1f1] px-[13px] py-[11px] text-[11px] text-[#b83c3c]">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-md border-0 bg-brass text-xs font-bold text-white transition duration-200 enabled:hover:bg-brass-dark disabled:cursor-not-allowed disabled:opacity-65"
              disabled={loading}
            >
              {loading ? "Please wait..." : codeStep ? "Verify code" : creating ? "Create account" : role === "owner" ? "Email me a code" : "Sign In"}
              {!loading && <ArrowRight size={18} />}
            </button>
            {role === "owner" && (
              <button
                type="button"
                className="mt-3 w-full text-xs font-bold text-brass"
                onClick={() => {
                  setCreating(!creating);
                  setCodeStep(false);
                  setError("");
                }}
              >
                {creating ? "I already have an account" : "New shop owner? Create an account"}
              </button>
            )}
          </form>
          <LegalLinks agree={creating && role === "owner"} />

          <div className="mt-6 rounded-md border border-sand-border bg-white px-4 py-3 text-center text-[11px] text-[#777]">
            Are you a staff member?{" "}
            <Link to="/staff-login" className="font-bold text-brass">Staff login</Link>
          </div>

          <div className="mt-[35px] flex justify-between gap-2.5 border-t border-sand-border pt-[17px] text-[8px] text-[#999] min-[381px]:text-[9px]">
            <span>Secure business workspace</span>
            <span>© 2026 Rent & Sell</span>
          </div>
        </div>
      </div>
    </div>
  );
}