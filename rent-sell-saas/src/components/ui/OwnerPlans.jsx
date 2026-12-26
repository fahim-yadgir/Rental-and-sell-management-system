import { useStored } from "../../data/store";
import { initialPlans, initialSubscriptions } from "../../data/plans";
import { trialDates } from "../../data/trial";
import { getSubscription } from "../../utils/permissions";
import { btnPrimary, btnSecondary } from "./classes";

// Owner side of the records the super admin sees on the Subscriptions page
export default function OwnerPlans({ business, showToast }) {
  const [plans] = useStored("platformPlans", initialPlans);
  const [subscriptions, setSubscriptions] = useStored("subscriptions", initialSubscriptions);

  const shop = business.name.trim();
  const mine = subscriptions.filter((s) => s.shop.trim().toLowerCase() === shop.toLowerCase());
  const current = getSubscription(shop);
  const request = mine.find((s) => s.status === "Requested");

  const add = (plan, extra, message) => {
    if (!shop || shop === "My Business") {
      showToast("Save your real business name first (Business settings).");
      return;
    }
    setSubscriptions((previous) => [
      ...previous.filter((s) => !(s.status === "Requested" && s.shop === shop)),
      {
        id: `SUB${Date.now()}`,
        shop,
        owner: business.owner,
        plan: plan.name,
        billingCycle: plan.billingCycle,
        ...extra,
      },
    ]);
    showToast(message);
  };

  return (
    <div className="my-4 space-y-3">
      <p className="text-sm text-slate-600">
        {current
          ? `${current.status === "Trial" ? "Free trial" : "Active"}: ${current.plan}${current.expiryDate ? `, valid until ${current.expiryDate}` : ""}`
          : "No active subscription. Basic limits apply."}
        {request && ` | Requested: ${request.plan} (waiting for approval)`}
      </p>
      {plans.filter((p) => p.status === "Active").map((plan) => (
        <div key={plan.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <span className="text-sm text-slate-800">
            <strong>{plan.name}</strong> · {plan.price ? `₹${plan.price} / ${plan.billingCycle}` : "Custom price"}
            {current?.plan === plan.name && (
              <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">Current plan</span>
            )}
          </span>
          <span className="flex gap-2">
            {mine.every((s) => s.status === "Requested") && (
              <button type="button" className={btnSecondary} onClick={() =>
                add(plan, { status: "Trial", amount: 0, paymentStatus: "Free", ...trialDates() }, `${plan.name} trial started.`)}>
                Start free trial
              </button>
            )}
            {current?.plan !== plan.name && <button type="button" className={btnPrimary} onClick={() =>
              add(plan, { status: "Requested", amount: plan.price, paymentStatus: "Pending", startDate: "", expiryDate: "" }, "Request sent to Super Admin.")}>
              Request plan
            </button>}
          </span>
        </div>
      ))}
    </div>
  );
}