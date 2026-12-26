import { X } from "lucide-react";

const sizes = {
  sm: "max-w-[420px]",
  md: "max-w-[520px]",
  lg: "max-w-[680px]",
};

export default function Modal({
  title,
  subtitle,
  onClose,
  size = "md",
  closeOnBackdrop = true,
  className = "",
  children,
}) {
  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-5 backdrop-blur-[3px]"
      onMouseDown={(event) => {
        if (closeOnBackdrop && onClose && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`animate-modal-enter max-h-[90vh] w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-[18px] shadow-[0_15px_50px_rgba(15,23,42,0.16)] min-[481px]:p-6 ${sizes[size]} ${className}`}
      >
        {title && (
          <div className="mb-[22px] flex items-start justify-between gap-[15px]">
            <div>
              <h3 className="text-[19px] font-bold text-slate-800">{title}</h3>
              {subtitle && (
                <p className="mt-[5px] text-xs text-slate-500">{subtitle}</p>
              )}
            </div>

            <button
              type="button"
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border-0 bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
              onClick={onClose}
            >
              <X size={19} />
            </button>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}