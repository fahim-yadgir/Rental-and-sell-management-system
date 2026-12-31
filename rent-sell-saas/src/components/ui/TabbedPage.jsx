import { useSearchParams } from "react-router-dom";

// Shows several existing pages as tabs. All stay mounted, so
// switching tabs does not reset their data, search or filters.
export default function TabbedPage({ tabs, hideTabs = false }) {
  const [params, setParams] = useSearchParams();
  const active = tabs.find((t) => t.id === params.get("tab"))?.id ?? tabs[0].id;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="tablist" hidden={hideTabs} className={hideTabs ? "hidden" : "flex gap-1 overflow-x-auto border-b border-slate-200"}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active === id}
            onClick={() => setParams({ tab: id }, { replace: true })}
            className={`-mb-px cursor-pointer whitespace-nowrap border-b-2 px-4 py-2.5 text-[13px] font-semibold ${
              active === id
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tabs.map(({ id, content }) => (
        <div key={id} role="tabpanel" hidden={active !== id}>
          {content}
        </div>
      ))}
    </div>
  );
}