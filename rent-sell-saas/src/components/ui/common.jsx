import { Search } from "lucide-react";

import { formInput } from "./classes";

/* ---------- Shared Tailwind class constants ---------- */

export const summaryTones = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-600",
  amber: "bg-amber-50 text-amber-600",
  slate: "bg-slate-100 text-slate-600",
};

export const statusTones = {
  green: "bg-green-100 text-green-700",
  amber: "bg-amber-100 text-amber-700",
  red: "bg-red-100 text-red-600",
  blue: "bg-blue-50 text-blue-600",
  slate: "bg-slate-100 text-slate-500",
};

export const thClass =
  "border-b border-slate-200 p-3.5 text-[10px] font-semibold tracking-[0.35px] whitespace-nowrap text-slate-500 uppercase";

// No text colour here on purpose: each cell sets its own.
export const tdClass =
  "border-b border-slate-100 px-3.5 py-[15px] text-xs whitespace-nowrap";

export const rowClass = "hover:bg-slate-50 [&:last-child>td]:border-b-0";

export const iconButton =
  "flex size-[30px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-slate-500 transition duration-200";

export const iconButtonHover = `${iconButton} hover:bg-blue-50 hover:text-blue-600`;
export const iconButtonDanger = `${iconButton} hover:bg-red-50 hover:text-red-600`;

export const selectClass = `${formInput} min-[701px]:w-[200px]`;

export const pageStack =
  "flex w-full min-w-0 flex-col gap-4 text-slate-800 min-[701px]:gap-[22px]";

export const panelClass =
  "overflow-hidden rounded-[10px] border border-slate-200 bg-white";

export const toolbarClass =
  "flex flex-col items-stretch justify-between gap-[15px] border-y border-slate-200 bg-slate-50 p-[13px] min-[701px]:flex-row min-[701px]:flex-wrap min-[701px]:items-center min-[701px]:px-5 min-[701px]:py-3.5";

export const footerClass =
  "border-t border-slate-200 p-[13px] text-[11px] text-slate-500 min-[701px]:px-5 min-[701px]:py-3.5";

export const textareaClass = `${formInput} h-auto resize-y py-2.5`;

/* ---------- Small shared components ---------- */

export function Toast({ message }) {
  if (!message) return null;

  return (
    <div className="fixed top-[75px] right-3 z-[10000] max-w-[calc(100vw-24px)] rounded-[7px] border-l-4 border-blue-600 bg-slate-800 px-[19px] py-[13px] text-xs text-white shadow-[0_5px_20px_rgba(15,23,42,0.15)] min-[701px]:top-[85px] min-[701px]:right-[25px]">
      {message}
    </div>
  );
}

export function PageHeader({ title, subtitle, children, bare = false }) {
  // bare: the page name is already in the top bar, so only the tools are shown
  if (bare) return <div className="flex flex-wrap items-center gap-2">{children}</div>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-[21px] font-bold text-slate-800 min-[701px]:text-[25px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-[13px] text-slate-500">{subtitle}</p>
        )}
      </div>

      {children && (
        <div className="flex w-full flex-col gap-2.5 min-[701px]:w-auto min-[701px]:flex-row">
          {children}
        </div>
      )}
    </div>
  );
}

export function SummaryCard({ icon: Icon, tone = "blue", label, value, hint }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2.5 rounded-[10px] border border-slate-200 bg-white px-3 py-3.5 min-[701px]:flex-row min-[701px]:items-center min-[701px]:gap-[15px] min-[701px]:p-5">
      <div
        className={`flex size-[43px] shrink-0 items-center justify-center rounded-[9px] ${summaryTones[tone]}`}
      >
        <Icon size={21} />
      </div>

      <div className="min-w-0">
        <p className="mb-[5px] text-[10px] font-medium text-slate-500 min-[701px]:text-xs">
          {label}
        </p>
        <h3 className="text-base font-bold text-slate-800 min-[701px]:text-[21px]">
          {value}
        </h3>
        {hint && (
          <small className="mt-[5px] block text-[9px] text-slate-400 min-[701px]:text-[11px]">
            {hint}
          </small>
        )}
      </div>
    </div>
  );
}

export function SummaryGrid({ children, compact = false }) {
  return (
    <div className={`grid grid-cols-2 gap-2.5 min-[1101px]:grid-cols-4 ${compact ? "compact-cards" : "min-[701px]:gap-4"}`}>
      {children}
    </div>
  );
}

export function PanelHeading({ title, subtitle, badge, children }) {
  return (
    <div className="flex flex-col items-start justify-between gap-[15px] p-[17px] min-[701px]:flex-row min-[701px]:items-center min-[701px]:p-5">
      <div>
        <h2 className="text-base font-semibold text-slate-800">{title}</h2>
        {subtitle && (
          <p className="mt-[5px] text-xs text-slate-500">{subtitle}</p>
        )}
      </div>

      {badge && (
        <span className="rounded-md bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-600">
          {badge}
        </span>
      )}

      {children}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, width = 300 }) {
  return (
    <div
      className="flex h-10 w-full max-w-full items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[11px] text-slate-400 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.08)] min-[701px]:w-[var(--search-w)]"
      style={{ "--search-w": `${width}px` }}
    >
      <Search size={17} className="shrink-0" />

      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-w-0 border-0 bg-transparent p-0 text-xs text-slate-800 outline-none placeholder:text-slate-400"
      />
    </div>
  );
}

// items: array of strings or { label, value }
export function FilterTabs({ items, value, onChange }) {
  return (
    <div className="flex items-center gap-[5px] overflow-x-auto pb-[3px] min-[701px]:flex-wrap min-[701px]:overflow-visible min-[701px]:pb-0">
      {items.map((item) => {
        const itemValue = typeof item === "string" ? item : item.value;
        const label = typeof item === "string" ? item : item.label;

        return (
          <button
            key={itemValue}
            type="button"
            className={`shrink-0 cursor-pointer rounded-md border px-3 py-2 text-[11px] font-semibold transition duration-200 ${
              value === itemValue
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
            }`}
            onClick={() => onChange(itemValue)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function TableWrap({ minWidth = 900, headings, children }) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        className="w-full border-collapse text-left"
        style={{ minWidth }}
      >
        <thead className="bg-slate-50">
          <tr>
            {headings.map((heading) => (
              <th key={heading} className={thClass}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="flex flex-col items-center px-5 py-[45px] text-center text-slate-400">
      <Icon size={36} />
      <h3 className="mt-3 mb-[5px] text-sm font-semibold text-slate-700">
        {title}
      </h3>
      <p className="text-xs">{text}</p>
    </div>
  );
}

export function StatusBadge({ tone = "slate", children }) {
  return (
    <span
      className={`inline-flex items-center rounded-[5px] px-[9px] py-[5px] text-[10px] font-semibold ${statusTones[tone]}`}
    >
      {children}
    </span>
  );
}

export function AmountBanner({ label, value, children }) {
  return (
    <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-center">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <h2 className="mt-1 text-[26px] font-bold text-blue-600">{value}</h2>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

// Label / value rows used inside detail modals. rows: [label, value]
export function DetailRows({ rows }) {
  return (
    <div className="border-t border-slate-200">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="flex items-start justify-between gap-5 border-b border-slate-200 py-[13px]"
        >
          <span className="shrink-0 text-[11px] text-slate-500">{label}</span>
          <strong className="text-right text-[13px] font-semibold [overflow-wrap:anywhere] text-slate-800">
            {value}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function FormActions({ onCancel, submitLabel }) {
  return (
    <div className="col-span-full flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end">
      <button
        type="button"
        className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-slate-200 bg-white px-3.5 text-[11px] font-semibold text-slate-700 transition-colors duration-200 hover:bg-slate-50 min-[481px]:w-auto"
        onClick={onCancel}
      >
        Cancel
      </button>

      <button
        type="submit"
        className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[7px] border border-blue-600 bg-blue-600 px-3.5 text-[11px] font-semibold text-white transition-colors duration-200 hover:bg-blue-700 min-[481px]:w-auto"
      >
        {submitLabel}
      </button>
    </div>
  );
}

// Totals box used in invoice forms and detail modals.
// rows: [label, value, { strong?: boolean, tone?: "red" }]
export function TotalBox({ rows }) {
  return (
    <div className="col-span-full rounded-lg border border-slate-200 bg-slate-50 p-4">
      {rows.map(([label, value, options = {}]) => (
        <div
          key={label}
          className={`flex items-center justify-between gap-4 py-1.5 text-xs ${
            options.strong
              ? "mt-1 border-y border-slate-200 py-2.5 text-[13px]"
              : ""
          }`}
        >
          <span
            className={options.strong ? "font-semibold text-slate-700" : "text-slate-500"}
          >
            {label}
          </span>
          <strong
            className={`font-bold ${
              options.tone === "red"
                ? "text-red-600"
                : options.strong
                  ? "text-base text-blue-600"
                  : "text-slate-800"
            }`}
          >
            {value}
          </strong>
        </div>
      ))}
    </div>
  );
}