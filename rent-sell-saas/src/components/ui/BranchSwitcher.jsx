import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { getBranches, activeBranch, getBranchLimit, addBranch, switchBranch } from "../../data/branches";

const row = "flex w-full items-center justify-between px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50";

export default function BranchSwitcher() {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const branches = getBranches();
  const current = activeBranch();
  const limit = getBranchLimit();
  // Above the limit (for example after a downgrade), extra branches are locked
  const trimmed = name.trim();
  const taken = branches.some((b) => b.name.toLowerCase() === trimmed.toLowerCase());

  return (
    <div className="border-y border-slate-100 py-1">
      <p className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase">Branches</p>
      {branches.map((branch, i) => (
        <button key={branch.id} type="button" className={`${row} disabled:opacity-40`} disabled={i >= limit}
          onClick={() => branch.id !== current && switchBranch(branch.id)}>
          {branch.name}
          {branch.id === current && <Check size={14} className="text-blue-600" />}
        </button>
      ))}
      <a href="/branches" className={row}>Manage branches</a>
      {branches.length >= limit ? (
        <p className="px-3 py-1 text-[11px] text-slate-400">Plan limit reached ({limit}). Upgrade to add more.</p>
      ) : adding ? (
        <div className="space-y-1 px-3 py-1">
          <input autoFocus aria-label="Branch name" placeholder="Branch name" value={name} onChange={(e) => setName(e.target.value)}
            className="w-full rounded border border-slate-300 px-2 py-1 text-xs" />
          <button type="button" disabled={!trimmed || taken} className="text-xs font-semibold text-blue-600 disabled:opacity-40"
            onClick={() => addBranch(trimmed)}>
            Create and switch
          </button>
        </div>
      ) : (
        <button type="button" className={row} onClick={() => setAdding(true)}>
          <span className="flex items-center gap-1"><Plus size={14} /> Add branch</span>
        </button>
      )}
    </div>
  );
}