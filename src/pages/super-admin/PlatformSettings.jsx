import { useState } from "react";
import {
  Globe,
  Bell,
  ShieldCheck,
  CreditCard,
  Save,
  RotateCcw,
  Lock,
  UserPlus,
  Database,
  AlertTriangle,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import FormGroup from "../../components/ui/FormGroup";
import { PageHeader, pageStack } from "../../components/ui/common";
import { useStored } from "../../data/store";

const initialSettings = {
  platformName: "RentSell SaaS",
  supportEmail: "support@rentsell.com",
  supportPhone: "+91 9876543210",
  website: "https://rentsell.com",

  allowRegistration: true,
  requireEmailVerification: true,
  allowOwnerRegistration: true,

  emailNotifications: true,
  newShopNotification: true,
  paymentNotification: true,
  systemAlerts: true,

  twoFactorAuth: false,
  sessionSecurity: true,
  loginAttemptLimit: true,

  maintenanceMode: false,
  automaticBackup: true,
  activityLogging: true,

  defaultTrialDays: "14",
  defaultCurrency: "INR",
  defaultPlan: "Basic",
};

const tabs = [
  { id: "general", label: "General", icon: Globe },
  { id: "registration", label: "Registration", icon: UserPlus },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "system", label: "System", icon: Database },
];

const generalFields = [
  { key: "platformName", label: "Platform Name" },
  { key: "supportEmail", label: "Support Email", type: "email" },
  { key: "supportPhone", label: "Support Phone" },
  { key: "website", label: "Website URL" },
];

// Tabs made of on/off switches. Each switch maps to a key in `settings`.
const toggleSections = {
  registration: {
    icon: UserPlus,
    title: "Registration Settings",
    subtitle: "Control new shop and owner registrations.",
    toggles: [
      {
        key: "allowRegistration",
        label: "Allow New Registrations",
        description: "Allow new businesses to register on the platform.",
      },
      {
        key: "allowOwnerRegistration",
        label: "Owner Registration",
        description: "Allow business owners to create accounts.",
      },
      {
        key: "requireEmailVerification",
        label: "Email Verification",
        description: "Require email verification during registration.",
      },
    ],
  },

  notifications: {
    icon: Bell,
    title: "Notification Settings",
    subtitle: "Manage platform notification preferences.",
    toggles: [
      {
        key: "emailNotifications",
        label: "Email Notifications",
        description: "Enable platform email notifications.",
      },
      {
        key: "newShopNotification",
        label: "New Shop Notifications",
        description: "Receive notifications when a new shop registers.",
      },
      {
        key: "paymentNotification",
        label: "Payment Notifications",
        description: "Receive payment and transaction notifications.",
      },
      {
        key: "systemAlerts",
        label: "System Alerts",
        description: "Receive important platform alerts.",
      },
    ],
  },

  security: {
    icon: ShieldCheck,
    title: "Security Settings",
    subtitle: "Manage platform security preferences.",
    toggles: [
      {
        key: "twoFactorAuth",
        label: "Two-Factor Authentication",
        description: "Enable an additional authentication requirement.",
      },
      {
        key: "sessionSecurity",
        label: "Session Security",
        description: "Enable additional session protection.",
      },
      {
        key: "loginAttemptLimit",
        label: "Login Attempt Limit",
        description: "Limit repeated failed login attempts.",
      },
    ],
    notice: {
      icon: Lock,
      text: "Security settings must also be enforced by your backend. These frontend switches do not provide actual protection.",
    },
  },

  system: {
    icon: Database,
    title: "System Settings",
    subtitle: "Manage platform maintenance and data settings.",
    toggles: [
      {
        key: "maintenanceMode",
        label: "Maintenance Mode",
        description: "Prepare the platform for scheduled maintenance.",
      },
      {
        key: "automaticBackup",
        label: "Automatic Backup",
        description: "Enable automatic database backup configuration.",
      },
      {
        key: "activityLogging",
        label: "Activity Logging",
        description: "Enable platform activity logging configuration.",
      },
    ],
    notice: {
      icon: AlertTriangle,
      text: "Maintenance mode and backup settings require backend implementation before they can affect the live platform.",
    },
  },
};

/* ---------- Small components ---------- */

function Toggle({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-[15px] border-b border-slate-100 py-[17px]">
      <div>
        <strong className="text-[13px] text-slate-800">{label}</strong>
        {description && (
          <p className="mt-[5px] text-[11px] leading-normal text-slate-400">
            {description}
          </p>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`h-6 w-[43px] shrink-0 cursor-pointer rounded-full border-0 p-[3px] transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
          checked ? "bg-blue-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`block size-[18px] rounded-full bg-white transition-transform duration-200 ${
            checked ? "translate-x-[19px]" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

function SectionHeading({ icon: Icon, title, subtitle }) {
  return (
    <div className="mb-[15px] flex items-center gap-3 border-b border-slate-200 pb-5 text-blue-600">
      <Icon size={20} />
      <div>
        <h2 className="mb-[5px] text-[17px] font-bold text-slate-800">
          {title}
        </h2>
        <p className="text-xs text-slate-400">{subtitle}</p>
      </div>
    </div>
  );
}

function Notice({ icon: Icon, children }) {
  return (
    <div className="mt-[22px] flex items-start gap-[11px] rounded-lg bg-blue-50 p-3.5 text-blue-600">
      <Icon size={18} className="shrink-0" />
      <p className="text-[11px] leading-relaxed text-slate-600">{children}</p>
    </div>
  );
}

const formGrid = "grid grid-cols-1 gap-5 min-[551px]:grid-cols-2";

/* ---------- Page ---------- */

export default function PlatformSettings() {
  const [activeTab, setActiveTab] = useState("general");
  const [settings, setSettings] = useStored("platformSettings", initialSettings);
  const [savedMessage, setSavedMessage] = useState("");

  const updateSetting = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSavedMessage("");
  };

  const handleSave = () => {
    // Frontend demonstration only.
    // Connect this action to your backend settings API later.
    setSavedMessage("Settings saved in this session.");
  };

  const handleReset = () => {
    setSettings(initialSettings);
    setSavedMessage("Settings reset to default values.");
  };

  const section = toggleSections[activeTab];

  return (
    <div className={pageStack}>
      <PageHeader
        title="Platform Settings"
        subtitle="Manage global settings, security, registration and platform configuration."
      />

      <div className="grid grid-cols-1 items-start gap-5 min-[801px]:grid-cols-[220px_minmax(0,1fr)]">
        {/* SIDEBAR TABS */}

        <aside className="flex flex-wrap gap-[5px] rounded-xl border border-slate-200 bg-white p-4 min-[801px]:flex-col">
          <h3 className="mt-1 mr-0 mb-[15px] ml-2 w-full text-[10px] tracking-[1px] text-slate-400">
            SETTINGS MENU
          </h3>

          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                className={`flex w-auto cursor-pointer items-center gap-[11px] rounded-[7px] border-0 p-3 text-left text-xs transition-colors duration-200 min-[801px]:w-full ${
                  isActive
                    ? "bg-blue-50 font-bold text-blue-600"
                    : "bg-transparent text-slate-500 hover:bg-slate-50 hover:text-blue-600"
                }`}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSavedMessage("");
                }}
              >
                <Icon size={17} />
                {tab.label}
              </button>
            );
          })}
        </aside>

        {/* CONTENT */}

        <main className="min-w-0 rounded-xl border border-slate-200 bg-white p-[17px] min-[551px]:p-6">
          {activeTab === "general" && (
            <section>
              <SectionHeading
                icon={Globe}
                title="General Settings"
                subtitle="Configure your platform information."
              />

              <div className={formGrid}>
                {generalFields.map((field) => (
                  <FormGroup key={field.key} label={field.label}>
                    <input
                      type={field.type || "text"}
                      value={settings[field.key]}
                      onChange={(event) =>
                        updateSetting(field.key, event.target.value)
                      }
                      className={formInput}
                    />
                  </FormGroup>
                ))}
              </div>
            </section>
          )}

          {section && (
            <section>
              <SectionHeading
                icon={section.icon}
                title={section.title}
                subtitle={section.subtitle}
              />

              {section.toggles.map((toggle) => (
                <Toggle
                  key={toggle.key}
                  label={toggle.label}
                  description={toggle.description}
                  checked={settings[toggle.key]}
                  onChange={(value) => updateSetting(toggle.key, value)}
                />
              ))}

              {section.notice && (
                <Notice icon={section.notice.icon}>{section.notice.text}</Notice>
              )}
            </section>
          )}

          {activeTab === "subscription" && (
            <section>
              <SectionHeading
                icon={CreditCard}
                title="Subscription Settings"
                subtitle="Configure default subscription preferences."
              />

              <div className={formGrid}>
                <FormGroup label="Default Trial Period (Days)">
                  <input
                    type="number"
                    min="0"
                    value={settings.defaultTrialDays}
                    onChange={(event) =>
                      updateSetting("defaultTrialDays", event.target.value)
                    }
                    className={formInput}
                  />
                </FormGroup>

                <FormGroup label="Default Currency">
                  <select
                    value={settings.defaultCurrency}
                    onChange={(event) =>
                      updateSetting("defaultCurrency", event.target.value)
                    }
                    className={formInput}
                  >
                    <option value="INR">INR - Indian Rupee</option>
                    <option value="USD">USD - US Dollar</option>
                    <option value="EUR">EUR - Euro</option>
                    <option value="GBP">GBP - British Pound</option>
                  </select>
                </FormGroup>

                <FormGroup label="Default Subscription Plan">
                  <select
                    value={settings.defaultPlan}
                    onChange={(event) =>
                      updateSetting("defaultPlan", event.target.value)
                    }
                    className={formInput}
                  >
                    <option value="Basic">Basic</option>
                    <option value="Plus">Plus</option>
                    <option value="Pro">Pro</option>
                  </select>
                </FormGroup>
              </div>
            </section>
          )}

          {/* SAVE ACTIONS */}

          <div className="mt-[30px] flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-5">
            <div
              role="status"
              className="w-full text-xs text-green-600 min-[551px]:mr-auto min-[551px]:w-auto"
            >
              {savedMessage}
            </div>

            <button
              type="button"
              className={`${btnSecondary} flex-1 min-[551px]:flex-none`}
              onClick={handleReset}
            >
              <RotateCcw size={16} />
              Reset
            </button>

            <button
              type="button"
              className={`${btnPrimary} flex-1 min-[551px]:flex-none`}
              onClick={handleSave}
            >
              <Save size={16} />
              Save Settings
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}