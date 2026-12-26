import { useStored } from "../../data/store";
import { initialPayments } from "../../data/sampleData";

// Shows who collected the money for one sale or rental
export default function CollectedPayments({ reference }) {
  const [payments] = useStored("payments", initialPayments);
  const received = payments.filter(
    (p) => p.reference === reference && p.type === "Customer Payment"
  );
  if (!received.length) return null;

  return (
    <div className="mt-4">
      <h3 className="mb-2 text-[13px] font-semibold text-slate-800">Payments collected</h3>
      {received.map((p) => (
        <div key={p.id} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-xs">
          <div className="flex flex-col gap-1">
            <strong className="text-slate-800">{p.collectedByName ?? "Collector not recorded"}</strong>
            <span className="text-slate-500">
              {p.collectedAt ? new Date(p.collectedAt).toLocaleString("en-IN") : p.date}, {p.method}
              {p.verificationStatus ? `, ${p.verificationStatus}` : ""}
            </span>
          </div>
          <strong className="text-slate-800">₹{Number(p.amount).toLocaleString("en-IN")}</strong>
        </div>
      ))}
    </div>
  );
}