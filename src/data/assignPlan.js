// Keeps the plan the super admin picks in step with the subscriptions list,
// which is what the owner's side reads.
import { initialPlans } from "./plans";

const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
const today = () => new Date().toLocaleDateString("en-CA");
const isLive = (s) => ["Active", "Trial"].includes(s.status) && (!s.expiryDate || s.expiryDate >= today());

// The shop's live plan, or the plan written on its record if it has no subscription
export function planOf(subscriptions, shop, fallback) {
  return subscriptions.find((s) => isLive(s) && same(s.shop, shop))?.plan ?? fallback;
}

// Returns a new subscriptions list in which this shop is on the chosen plan.
// oldShop is the previous name when the shop is being renamed.
export function assignPlan(subscriptions, { shop, oldShop = shop, owner, plan }) {
  const isMine = (s) => same(s.shop, shop) || same(s.shop, oldShop);
  const current = subscriptions.find((s) => isMine(s) && isLive(s));

  if (current?.plan === plan) {
    return subscriptions.map((s) => (s === current ? { ...s, shop: shop.trim(), owner } : s));
  }

  let saved;
  try {
    saved = JSON.parse(localStorage.getItem("rentsell:platformPlans"));
  } catch {
    saved = null;
  }
  const details = (saved ?? initialPlans).find((p) => p.name === plan);

  return [
    ...subscriptions.filter((s) => !isMine(s)),
    {
      id: `SUB${Date.now()}`,
      shop: shop.trim(),
      owner,
      plan,
      billingCycle: details?.billingCycle ?? "Monthly",
      amount: details?.price ?? 0,
      status: "Active",
      paymentStatus: "Pending",
      startDate: today(),
      expiryDate: "",
    },
  ];
}