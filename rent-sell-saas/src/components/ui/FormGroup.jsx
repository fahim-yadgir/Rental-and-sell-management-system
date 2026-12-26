export default function FormGroup({ label, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-[7px]">
      <span className="text-[11px] font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}