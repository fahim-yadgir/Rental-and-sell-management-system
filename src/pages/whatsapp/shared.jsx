import { TriangleAlert } from "lucide-react";
import { useStored } from "../../data/store";
import { defaultSettings } from "../../data/sampleData";
import { initialSubscriptions } from "../../data/plans";
import { getCurrentPlan } from "../../utils/permissions";
import { useWallet } from "../../data/whatsapp";

export const card = "rounded-xl border border-slate-200 bg-white p-4 sm:p-5";

export function useShop() {
  const [settings] = useStored("settings", defaultSettings);
  useStored("subscriptions", initialSubscriptions);
  const shop = settings.business.name.trim().toLowerCase();
  const plan = getCurrentPlan();
  const wallet = useWallet(shop);
  const allowed = plan !== "Basic" && (plan === "Plus" ? wallet.config.plus : wallet.config.pro);
  return { shop, plan, wallet, allowed };
}

export function LowBalance() {
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
      <TriangleAlert size={18} className="shrink-0" />
      Balance is low. Messages may stop when your wallet balance is insufficient. Please recharge.
    </div>
  );
}

export function Locked({ plan }) {
  return (
    <p className={`${card} text-sm text-slate-600`}>
      {plan === "Basic" ? "WhatsApp requires the Plus or Pro plan." : "WhatsApp is currently disabled for your plan by the platform admin."}
    </p>
  );
}