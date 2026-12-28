// The owner's plan as the server has it
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { btnSecondary } from "./classes";

export default function ServerPlans({ showToast }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.all([api("/plans"), api("/subscription")])
      .then(([plans, mine]) => setData({ plans, mine }))
      .catch((error) => showToast(error.message));
  }, []);

  if (!data) return <p className="text-xs text-slate-500">Loading plans…</p>;

  const startTrial = async (plan) => {
    try {
      const { csrfToken } = await api("/auth/me");
      await api("/subscription/trial", { method: "POST", csrf: csrfToken, body: { planId: plan.id } });
      window.location.reload();
    } catch (error) {
      showToast(error.message);
    }
  };

  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      {data.plans.map((plan) => (
        <div key={plan.id} className="rounded-lg border border-slate-200 p-3 text-xs text-slate-600">
          <strong className="block text-sm text-slate-800">{plan.name}</strong>
          ₹{plan.pricePaise / 100} a month, {plan.staffLimit} staff
          {plan.id === data.mine.plan.id ? (
            <span className="mt-2 block font-semibold text-green-600">Current plan</span>
          ) : (
            !data.mine.subscription && plan.name !== "Basic" && (
              <button type="button" className={`${btnSecondary} mt-2`} onClick={() => startTrial(plan)}>Start free trial</button>
            )
          )}
        </div>
      ))}
      <p className="text-xs text-slate-500 md:col-span-2">To buy or change a paid plan, contact the platform admin.</p>
    </div>
  );
}