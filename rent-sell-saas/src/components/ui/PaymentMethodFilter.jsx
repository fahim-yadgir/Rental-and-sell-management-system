const PAYMENT_METHODS = [
  { value: "all", label: "Payment Method" },
  { value: "Cash", label: "Cash" },
  { value: "Online", label: "Online" },
  { value: "UPI", label: "UPI" },
  { value: "Card", label: "Card" },
  { value: "Bank Transfer", label: "Bank Transfer" },
  { value: "Credit Card", label: "Credit Card" },
  { value: "Debit Card", label: "Debit Card" },
  { value: "Cheque", label: "Cheque" },
  { value: "Other", label: "Other" },
];

export default function PaymentMethodFilter({ value = "all", onChange, extra = [], allLabel }) {
  const known = new Set(PAYMENT_METHODS.map((method) => method.value));
  const options = [...PAYMENT_METHODS, ...extra.filter((name) => !known.has(name)).map((name) => ({ value: name, label: name }))];
  return (
    <select
      id="payment-method-filter"
      aria-label="Payment Method"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-w-[145px] cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-700 outline-none transition hover:bg-slate-50 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
    >
      {options.map((method) => (
        <option key={method.value} value={method.value}>
          {(method.value === "all" && allLabel) || method.label}
        </option>
      ))}
    </select>
  );
}