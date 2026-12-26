import { useState } from "react";
import { btnSecondary, formInput } from "./classes";

// Records items that come back early. Late fee and deposit are settled
// at the final "Confirm Return".
export default function PartialReturn({ rental, onSave }) {
  const [back, setBack] = useState({});

  const save = () => {
    const items = rental.items.map((item, i) => ({
      ...item,
      returnedQty: Math.min(
        Number(item.quantity),
        (item.returnedQty || 0) + Math.max(0, Math.floor(Number(back[i]) || 0))
      ),
    }));
    onSave(items);
    setBack({});
  };

  return (
    <div className="my-3 space-y-2 rounded-lg border border-slate-200 p-3">
      <p className="text-sm font-semibold text-slate-800">Partial return</p>
      {rental.items.map((item, i) => {
        const left = item.quantity - (item.returnedQty || 0);
        return (
          <label key={i} className="flex items-center justify-between gap-3 text-sm text-slate-600">
            {item.name}: {left} of {item.quantity} still out
            <input type="number" min="0" max={left} disabled={!left} value={back[i] ?? ""}
              onChange={(e) => setBack({ ...back, [i]: e.target.value })} className={`${formInput} w-20`} />
          </label>
        );
      })}
      <button type="button" className={btnSecondary} onClick={save}>Save returned items</button>
    </div>
  );
}