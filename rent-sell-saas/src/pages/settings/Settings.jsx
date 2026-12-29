import AlertsPanel from "../../components/ui/AlertsPanel";
import { api } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { askConfirm } from "../../components/ui/Confirm";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Store,
  FileText,
  Receipt,
  CalendarDays,
  Bell,
  MessageCircle,
  CreditCard,
  ShieldCheck,
  Save,
  Building2,
  Upload,
  CheckCircle,
  Lock,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import FormGroup from "../../components/ui/FormGroup";
import {
  PageHeader,
  Toast,
  pageStack,
  panelClass,
  textareaClass,
} from "../../components/ui/common";
import { useStored } from "../../data/store";
import { initialSubscriptions } from "../../data/plans";
import { getCurrentPlan, getStaffLimit, getSubscription, planHasExtras } from "../../utils/permissions";
import OwnerPlans from "../../components/ui/OwnerPlans";
import ServerPlans from "../../components/ui/ServerPlans";
import { useClearSampleData } from "../../data/shop";
import { defaultSettings } from "../../data/sampleData";

const sections = [
  { id: "business", label: "Business Profile", icon: Store },
  { id: "invoice", label: "Invoice Settings", icon: FileText },
  { id: "tax", label: "Tax Settings", icon: Receipt },
  { id: "rental", label: "Rental Settings", icon: CalendarDays },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { id: "subscription", label: "Subscription", icon: CreditCard },
];

// Makes the logo small (240px at most), so it is quick to load and cheap to store
const shrinkImage = (source) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => {
    const scale = Math.min(1, 240 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL("image/png");
    if (png.length <= 90_000) return resolve(png);
    // JPEG has no transparency, so give it a white background
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    resolve(canvas.toDataURL("image/jpeg", 0.85));
  };
  image.onerror = reject;
  image.src = source;
});

export default function Settings() {
  const clearSampleData = useClearSampleData();

  const handleClearSamples = async () => {
    const ok = await askConfirm(
      "Remove all sample records, including any you have edited? Records you added are kept. This cannot be undone."
    );
    if (!ok) return;
    clearSampleData();
    window.alert("Sample data removed.");
  };
  const [params] = useSearchParams();
  const wanted = params.get("section");
  const [activeSection, setActiveSection] = useState(wanted || "business");
  // The plan card in the sidebar links straight to a section
  useEffect(() => {
    if (wanted) setActiveSection(wanted);
  }, [wanted]);
  const [settings, setSettings] = useStored("settings", defaultSettings);
  const [toast, setToast] = useState("");
  useStored("subscriptions", initialSubscriptions); // redraw when the plan changes
  const locked =
    !planHasExtras() && ["notifications", "whatsapp"].includes(activeSection);

  const updateSection = (section, field, value) => {
    setSettings((previous) => ({
      ...previous,
      [section]: {
        ...previous[section],
        [field]: value,
      },
    }));
  };

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  // Show the server's business details, so saving from a new browser does not replace them
  const { user } = useAuth();
  const onServer = !!user?.server && user.role === "owner";
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!onServer) return;
    Promise.all([api("/shop"), api("/sales/tax-settings"), api("/rentals/settings"), api("/shop/logo").catch(() => ({}))])
      .then(([{ name, address, phone, gstin, bill }, savedTax, savedRental, { logo }]) => {
        setSettings((previous) => {
          const { footer, showGst, taxLabel, ...contact } = bill ?? {};
          return {
            ...previous,
            business: {
              ...previous.business, ...contact, name, ...(logo && { logo }),
              ...((bill || address) && { address }), ...((bill || phone) && { phone }), ...((bill || gstin) && { gstin }),
            },
            invoice: { ...previous.invoice, ...(bill && { footer, showGst }) },
            tax: {
              ...previous.tax, ...(taxLabel && { taxLabel }),
              enabled: savedTax.enabled, pricesIncludeTax: savedTax.included, gstRate: savedTax.rateBp / 100,
            },
            rental: { ...previous.rental, lateFee: savedRental.lateFeePaisePerDay / 100, gracePeriod: savedRental.graceDays },
          };
        });
        setLoaded(true);
      })
      .catch((error) => showToast(error.message));
  }, [onServer]);

  const saveToServer = async () => {
    const { business, invoice, tax, rental } = settings;
    const text = (value) => String(value ?? "").trim();
    const { csrfToken } = await api("/auth/me");
    const put = (path, body) => api(path, { method: "PUT", csrf: csrfToken, body });
    await api("/shop", {
      method: "PATCH",
      csrf: csrfToken,
      body: {
        name: text(business.name), address: text(business.address), phone: text(business.phone), gstin: text(business.gstin),
        bill: {
          email: text(business.email), city: text(business.city), state: text(business.state), pincode: text(business.pincode),
          footer: text(invoice.footer), taxLabel: text(tax.taxLabel), showGst: !!invoice.showGst,
        },
      },
    });
    if (business.logo) await put("/shop/logo", { logo: business.logo });
    await put("/sales/tax-settings", {
      enabled: !!tax.enabled, included: !!tax.pricesIncludeTax, rateBp: Math.round(Number(tax.gstRate || 0) * 100),
    });
    await put("/rentals/settings", {
      lateFeePaisePerDay: Math.round(Number(rental.lateFee || 0) * 100), graceDays: Math.trunc(Number(rental.gracePeriod) || 0),
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!(await askConfirm("Save these settings?"))) return;

    if (onServer) {
      if (!loaded) return showToast("Business details are not loaded yet. Reload and try again.");
      try {
        await saveToServer();
      } catch (error) {
        return showToast(error.message);
      }
    }
    showToast("Settings saved.");
  };

  // Text / number / select input bound to settings[section][field]
  const field = (section, key, label, props = {}) => {
    const { full, hint, options, rows, ...inputProps } = props;

    let control;

    if (options) {
      control = (
        <select
          value={settings[section][key]}
          onChange={(e) => updateSection(section, key, e.target.value)}
          className={formInput}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      );
    } else if (rows) {
      control = (
        <textarea
          rows={rows}
          value={settings[section][key]}
          onChange={(e) => updateSection(section, key, e.target.value)}
          className={textareaClass}
          {...inputProps}
        />
      );
    } else {
      control = (
        <input
          value={settings[section][key]}
          onChange={(e) => updateSection(section, key, e.target.value)}
          className={formInput}
          {...inputProps}
        />
      );
    }

    return (
      <div className={full ? "col-span-full" : ""}>
        <FormGroup label={label}>
          {control}
          {hint && <small className="text-[11px] text-slate-400">{hint}</small>}
        </FormGroup>
      </div>
    );
  };

  const toggle = (section, key, label, description) => (
    <SettingToggle
      label={label}
      description={description}
      checked={settings[section][key]}
      onChange={(value) => updateSection(section, key, value)}
    />
  );

  const renderBusiness = () => (
    <>
      <SectionHeading
        title="Business Profile"
        subtitle="Manage your shop information and contact details."
      />

      <div className="mb-6 flex flex-col items-start gap-4 rounded-[10px] border border-slate-200 bg-slate-50 p-4 min-[481px]:flex-row min-[481px]:items-center">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400">
          <Building2 size={27} />
        </div>

        <div>
          <strong className="text-[13px] font-semibold text-slate-800">
            Business Logo
          </strong>
          <p className="mt-1 mb-2.5 text-xs text-slate-500">
            Upload your business logo for invoices.
          </p>
          <input
            type="file"
            accept="image/png,image/jpeg"
            aria-label="Upload logo"
            className="text-xs"
            onChange={(event) => {
              const file = event.target.files[0];
              if (!file) return;
              if (file.size > 200 * 1024) {
                showToast("Choose an image under 200 KB.");
                return;
              }
              const reader = new FileReader();
              reader.onload = () => shrinkImage(reader.result)
                .then((logo) => {
                  setSettings((previous) => ({
                    ...previous,
                    business: { ...previous.business, logo },
                  }));
                  showToast("Logo added. Press Save to keep it.");
                })
                .catch(() => showToast("Could not read that image."));
              reader.readAsDataURL(file);
            }}
          />
          {settings.business.logo && <img src={settings.business.logo} alt="Your logo" className="mt-2 h-12" />}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[701px]:grid-cols-2">
        {field("business", "name", "Business Name *", {
          placeholder: "Enter business name",
        })}
        {field("business", "owner", "Owner Name", {
          placeholder: "Enter owner name",
        })}
        {field("business", "phone", "Phone Number", {
          placeholder: "Enter phone number",
        })}
        {field("business", "email", "Email Address", {
          type: "email",
          placeholder: "Enter email address",
        })}
        {field("business", "address", "Business Address", {
          full: true,
          rows: 3,
          placeholder: "Enter complete business address",
        })}
        {field("business", "city", "City", { placeholder: "Enter city" })}
        {field("business", "state", "State", { placeholder: "Enter state" })}
        {field("business", "pincode", "PIN Code", {
          placeholder: "Enter PIN code",
        })}
        {field("business", "gstin", "GSTIN", {
          placeholder: "Enter GSTIN (optional)",
        })}
      </div>
    </>
  );

  const renderInvoice = () => (
    <>
      <SectionHeading
        title="Invoice Settings"
        subtitle="Customize your sales and rental invoice preferences."
      />

      <div className="grid grid-cols-1 gap-4 min-[701px]:grid-cols-2">
        {/* The server numbers its own bills */}
        {!onServer && field("invoice", "prefix", "Invoice Prefix")}
        {!onServer && field("invoice", "nextNumber", "Next Invoice Number", {
          type: "number",
          min: "1",
        })}
        {field("invoice", "footer", "Invoice Footer Message", {
          full: true,
          rows: 3,
        })}
      </div>

      <Options>
        {toggle(
          "invoice",
          "showLogo",
          "Show business logo",
          "Shown at the top of printed bills."
        )}
        {toggle(
          "invoice",
          "showGst",
          "Show GST details",
          "Display applicable GST information on invoices."
        )}
      </Options>
    </>
  );

  const renderTax = () => (
    <>
      <SectionHeading
        title="Tax Settings"
        subtitle="Configure the default tax preferences for your business."
      />

      <Options className="mt-0 mb-6">
        {toggle(
          "tax",
          "enabled",
          "Enable tax calculation",
          "Allow tax calculations on sales and rental invoices."
        )}
        {toggle(
          "tax",
          "pricesIncludeTax",
          "Prices include tax",
          "Prices already include tax on new bills."
        )}
      </Options>

      <div className="grid grid-cols-1 gap-4 min-[701px]:grid-cols-2">
        {field("tax", "taxLabel", "Tax Name")}
        {field("tax", "gstRate", "Default Tax Rate (%)", {
          type: "number",
          min: "0",
          max: "100",
        })}
      </div>
    </>
  );

  const renderRental = () => (
    <>
      <SectionHeading
        title="Rental Settings"
        subtitle="Set default rental duration and return policies."
      />

      <div className="grid grid-cols-1 gap-4 min-[701px]:grid-cols-2">
        {field("rental", "defaultUnit", "Default Rental Duration", {
          options: ["Daily", "Weekly", "Monthly"],
        })}
        {field("rental", "gracePeriod", "Grace Period (Days)", {
          type: "number",
          min: "0",
        })}
        {field("rental", "lateFee", "Default Late Fee (₹)", {
          type: "number",
          min: "0",
        })}
      </div>

      <Options>
        {toggle(
          "rental",
          "depositRequired",
          "Security deposit required",
          "Enable security deposit collection for rentals."
        )}
        {toggle(
          "rental",
          "allowPartialReturn",
          "Allow partial returns",
          "Record items that come back early."
        )}
      </Options>
    </>
  );

  const renderNotifications = () => (
    <>
      <AlertsPanel />
      <SectionHeading
        title="Notifications"
        subtitle="Choose which business alerts you want to receive."
      />

      <Options className="mt-0">
        {toggle(
          "notifications",
          "lowStock",
          "Low stock alerts",
          "Get notified when product quantity reaches minimum stock."
        )}
        {toggle(
          "notifications",
          "upcomingRental",
          "Upcoming rental returns",
          "Receive alerts before rental return dates."
        )}
        {toggle(
          "notifications",
          "overdueRental",
          "Overdue rental alerts",
          "Get notified when rental items are not returned on time."
        )}
        {toggle(
          "notifications",
          "pendingPayment",
          "Pending payment alerts",
          "Receive alerts for outstanding customer payments."
        )}
        {toggle(
          "notifications",
          "expiry",
          "Product expiry alerts",
          "Receive alerts for products with expiry dates."
        )}
      </Options>
    </>
  );

  const renderWhatsapp = () => (
    <>
      <SectionHeading
        title="WhatsApp Integration"
        subtitle="Configure WhatsApp sharing and reminder preferences."
      />

      <Options className="mt-0 mb-6">
        {toggle(
          "whatsapp",
          "enabled",
          "Enable WhatsApp features",
          "Enable WhatsApp sharing and messaging features."
        )}
      </Options>

      <div className="grid grid-cols-1 gap-4">
        {field("whatsapp", "number", "WhatsApp Business Number", {
          type: "tel",
          placeholder: "Enter number with country code",
          hint: "Example: +919876543210",
        })}
      </div>

      <Options>
        {toggle(
          "whatsapp",
          "rentalReminder",
          "Rental reminders",
          "Share upcoming and overdue rental reminders."
        )}
        {toggle(
          "whatsapp",
          "paymentReminder",
          "Payment reminders",
          "Share outstanding payment reminders."
        )}
        {toggle(
          "whatsapp",
          "invoiceSharing",
          "Invoice sharing",
          "Allow invoices to be shared through WhatsApp."
        )}
      </Options>

      <InfoBox icon={MessageCircle}>
        Actual automated WhatsApp messaging requires a supported WhatsApp
        Business integration and backend configuration.
      </InfoBox>
    </>
  );

  const renderSubscription = () => (
    <>
      <SectionHeading
        title="Subscription & Plan"
        subtitle="View your current platform subscription."
      />

      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-5">
        <div className="flex flex-col items-start justify-between gap-3 min-[481px]:flex-row">
          <div>
            <span className="text-[10px] font-bold tracking-[1.5px] text-blue-600">
              CURRENT PLAN
            </span>
            <h2 className="mt-1 text-xl font-bold text-slate-800">
              {getCurrentPlan()} Plan
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Your plan and limits.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-md bg-green-100 px-2.5 py-1.5 text-[11px] font-semibold text-green-700">
            <CheckCircle size={14} />
            {getSubscription()?.status ?? "No plan"}
          </span>
        </div>

        <div className="my-5 grid grid-cols-3 gap-3">
          {[
            ["Businesses", "1"],
            ["Branches", "1"],
            ["Staff", getStaffLimit()],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg border border-slate-200 bg-white p-3"
            >
              <span className="block text-[11px] text-slate-500">{label}</span>
              <strong className="mt-1 block text-sm font-bold text-slate-800">
                {value}
              </strong>
            </div>
          ))}
        </div>

        {onServer ? <ServerPlans showToast={showToast} /> : <OwnerPlans business={settings.business} showToast={showToast} />}
      </div>

    </>
  );

  const renderActiveSection = () => {
    if (locked) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <Lock size={22} className="text-amber-700" />
          <h2 className="text-base font-bold text-slate-800">Requires Plus or Pro</h2>
          <p className="text-sm text-slate-600">
            {activeSection === "whatsapp" ? "WhatsApp messages" : "Alerts"} are not included in the Basic plan.
          </p>
          <button type="button" className={btnPrimary} onClick={() => setActiveSection("subscription")}>
            View plans
          </button>
        </div>
      );
    }

    switch (activeSection) {
      case "business":
        return renderBusiness();
      case "invoice":
        return renderInvoice();
      case "tax":
        return renderTax();
      case "rental":
        return renderRental();
      case "notifications":
        return renderNotifications();
      case "whatsapp":
        return renderWhatsapp();
      case "subscription":
        return renderSubscription();
      default:
        return renderBusiness();
    }
  };

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      <PageHeader
        title="Settings"
        subtitle="Manage your business preferences and configurations."
      />

      <div className="grid grid-cols-1 items-start gap-4 min-[901px]:grid-cols-[240px_1fr] min-[701px]:gap-[22px]">
        {/* SECTION MENU */}

        <aside className={`${panelClass} p-3 min-[901px]:sticky min-[901px]:top-[84px]`}>
          <h3 className="px-2.5 pt-1.5 pb-2.5 text-[10px] font-bold tracking-[1.5px] text-slate-400">
            GENERAL SETTINGS
          </h3>

          <div className="flex gap-1 overflow-x-auto min-[901px]:flex-col min-[901px]:overflow-visible">
            {sections.map((section) => {
              const Icon = section.icon;

              return (
                <button
                  key={section.id}
                  type="button"
                  className={`flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border-0 px-3 py-2.5 text-left text-xs font-semibold whitespace-nowrap transition duration-200 ${
                    activeSection === section.id
                      ? "bg-blue-50 text-blue-600"
                      : "bg-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                  onClick={() => setActiveSection(section.id)}
                >
                  <Icon size={17} />
                  {section.label}
                  {!planHasExtras() && ["notifications", "whatsapp"].includes(section.id) && (
                    <Lock size={13} className="ml-auto" aria-label="Requires Plus or Pro" />
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* CONTENT */}

        <main className={`${panelClass} min-w-0 p-[17px] min-[701px]:p-6`}>
          <form onSubmit={handleSave}>
            {renderActiveSection()}

            {activeSection !== "subscription" && !locked && (
              <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
                <button type="submit" className={`${btnPrimary} w-full min-[481px]:w-auto`}>
                  <Save size={16} />
                  Save Settings
                </button>
              </div>
            )}
          </form>
        </main>
      </div>
      <section className="flex flex-col items-start gap-2 rounded-lg border border-red-200 bg-white p-4">
        <h3 className="text-[13px] font-semibold text-slate-800">Sample data</h3>
        <p className="text-xs text-slate-500">
          Remove the demo records before entering your real shop details.
        </p>
        <button
          type="button"
          onClick={handleClearSamples}
          className="cursor-pointer text-xs font-semibold text-red-600"
        >
          Clear sample data
        </button>
      </section>
    </div>
  );
}

/* ---------- Small presentational helpers ---------- */

function SectionHeading({ title, subtitle }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-bold text-slate-800">{title}</h2>
      <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function Options({ className = "mt-6", children }) {
  return (
    <div className={`overflow-hidden rounded-[10px] border border-slate-200 ${className}`}>
      {children}
    </div>
  );
}

function InfoBox({ icon: Icon, children }) {
  return (
    <div className="mt-5 flex items-start gap-3 rounded-[10px] border border-blue-100 bg-blue-50 px-4 py-3.5 text-blue-600">
      <Icon size={18} className="mt-0.5 shrink-0" />
      <p className="text-xs leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}

function SettingToggle({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3.5 last:border-b-0">
      <div>
        <strong className="text-[13px] font-semibold text-slate-800">
          {label}
        </strong>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`relative h-[22px] w-10 shrink-0 cursor-pointer rounded-full border-0 transition-colors duration-200 ${
          checked ? "bg-blue-600" : "bg-slate-300"
        }`}
        onClick={() => onChange(!checked)}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-[18px] rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? "translate-x-[18px]" : ""
          }`}
        />
      </button>
    </div>
  );
}