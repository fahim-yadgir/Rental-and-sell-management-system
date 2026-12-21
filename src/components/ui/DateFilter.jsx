import { formInput } from "./classes";

export const emptyDateFilter = { range: "all", from: "", to: "" };

const localDay = (daysAgo = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString("en-CA");
};

// True when a YYYY-MM-DD date falls inside the chosen range
export function inDateRange(date, { range, from, to }) {
  const today = localDay();
  if (range === "today") return date === today;
  if (range === "week") return date >= localDay(6) && date <= today;
  if (range === "month") return date?.slice(0, 7) === today.slice(0, 7);
  if (range === "custom") return (!from || date >= from) && (!to || date <= to);
  return true;
}

const options = [
  { value: "all", label: "All" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "This month" },
  { value: "custom", label: "Custom" },
];

export default function DateFilter({ value, onChange }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  const dateClass = `${formInput} min-[701px]:w-44`;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => set("range", option.value)}
          aria-pressed={value.range === option.value}
          className={`cursor-pointer rounded-lg border px-3.5 py-2 text-[13px] font-semibold ${
            value.range === option.value
              ? "border-blue-600 bg-blue-600 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          {option.label}
        </button>
      ))}

      {value.range === "custom" && (
        <>
          <input type="date" value={value.from} max={value.to || undefined} onChange={(e) => set("from", e.target.value)} className={dateClass} aria-label="From date" />
          <input type="date" value={value.to} min={value.from || undefined} onChange={(e) => set("to", e.target.value)} className={dateClass} aria-label="To date" />
        </>
      )}
    </div>
  );
}