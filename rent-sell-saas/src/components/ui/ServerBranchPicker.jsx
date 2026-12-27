import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { loadBranches, BRANCH_KEY } from "../../data/serverBranch";
import { useAuth } from "../../context/AuthContext";
import { btnSecondary, formInput } from "./classes";

export default function ServerBranchPicker() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const isOwner = user?.role === "owner";
  // Staff see only the branches the server assigns to them
  const show = user?.server && (isOwner || user.role === "staff");

  useEffect(() => {
    if (show) loadBranches().then(setData).catch((e) => setError(e.message));
  }, [show]);

  if (!show) return null;

  const choose = (id) => {
    localStorage.setItem(BRANCH_KEY, id);
    window.location.reload();
  };
  const add = async () => {
    try {
      const { csrfToken } = await api("/auth/me");
      const branch = await api("/branches", { method: "POST", body: { name: name.trim() }, csrf: csrfToken });
      choose(branch.id);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <label className="flex items-center gap-2">
        {isOwner ? "Stock branch" : "Branch"}
        <select className={`${formInput} w-44`} value={data?.branchId ?? ""} onChange={(e) => choose(e.target.value)}>
          {data?.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      {isOwner && (
        <>
          <input aria-label="New branch name" placeholder="New branch name" value={name} onChange={(e) => setName(e.target.value)} className={`${formInput} w-40`} />
          <button type="button" className={btnSecondary} disabled={name.trim().length < 2} onClick={add}>Add branch</button>
        </>
      )}
      {error && <span role="alert" className="text-red-600">{error}</span>}
    </div>
  );
}