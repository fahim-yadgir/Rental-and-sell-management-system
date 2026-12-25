import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Store,
  Users,
  CreditCard,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  MoreHorizontal,
  CheckCircle2,
  Clock3,
  XCircle,
} from "lucide-react";

import { btnSecondary } from "../../components/ui/classes";
import {
  PageHeader,
  PanelHeading,
  StatusBadge,
  TableWrap,
  pageStack,
  panelClass,
  rowClass,
  tdClass,
  summaryTones,
} from "../../components/ui/common";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import PaymentMethodFilter from "../../components/ui/PaymentMethodFilter";
import { initialTransactions } from "./Revenue";
import { useStored } from "../../data/store";
import { initialSubscriptions } from "../../data/plans";

const stats = [
  {
    title: "Total Shops",
    value: "1,248",
    change: "+12.8%",
    positive: true,
    icon: Store,
    description: "Compared to last month",
  },
  {
    title: "Total Owners",
    value: "1,186",
    change: "+8.4%",
    positive: true,
    icon: Users,
    description: "Compared to last month",
  },
  {
    title: "Active Subscriptions",
    value: "986",
    change: "+6.2%",
    positive: true,
    icon: CreditCard,
    description: "Compared to last month",
  },
  {
    title: "Platform Revenue",
    value: "₹4,85,600",
    change: "+14.5%",
    positive: true,
    icon: IndianRupee,
    description: "Compared to last month",
  },
];

const recentShops = [
  { name: "Shree Electronics", owner: "Rahul Sharma", plan: "Pro", date: "20 Dec 2026", status: "Active" },
  { name: "Modern Furniture", owner: "Amit Patil", plan: "Plus", date: "19 Dec 2026", status: "Active" },
  { name: "Royal Event Rentals", owner: "Sameer Khan", plan: "Business", date: "19 Dec 2026", status: "Pending" },
  { name: "Tech Equipment Hub", owner: "Vishal Deshmukh", plan: "Basic", date: "18 Dec 2026", status: "Active" },
  { name: "City Construction Tools", owner: "Rohit Jadhav", plan: "Plus", date: "17 Dec 2026", status: "Suspended" },
];

const activities = [
  {
    title: "New shop registered",
    description: "Shree Electronics created an account.",
    time: "10 minutes ago",
    icon: Store,
    type: "success",
  },
  {
    title: "Subscription upgraded",
    description: "Modern Furniture upgraded to Plus.",
    time: "35 minutes ago",
    icon: TrendingUp,
    type: "info",
  },
  {
    title: "Payment received",
    description: "₹2,999 subscription payment received.",
    time: "1 hour ago",
    icon: IndianRupee,
    type: "success",
  },
  {
    title: "Support request received",
    description: "A shop owner submitted a support ticket.",
    time: "2 hours ago",
    icon: AlertTriangle,
    type: "warning",
  },
];

const monthlyRevenue = [
  { month: "Jan", amount: 35 },
  { month: "Feb", amount: 48 },
  { month: "Mar", amount: 42 },
  { month: "Apr", amount: 60 },
  { month: "May", amount: 55 },
  { month: "Jun", amount: 72 },
  { month: "Jul", amount: 65 },
  { month: "Aug", amount: 82 },
  { month: "Sep", amount: 70 },
  { month: "Oct", amount: 88 },
  { month: "Nov", amount: 78 },
  { month: "Dec", amount: 96 },
];

const yAxisLabels = ["₹1L", "₹75K", "₹50K", "₹25K", "₹0"];

const plans = [
  { name: "Basic", shops: 320, percentage: 32, fill: "bg-blue-600" },
  { name: "Plus", shops: 410, percentage: 42, fill: "bg-green-500" },
  { name: "Pro", shops: 190, percentage: 19, fill: "bg-amber-500" },
  { name: "Business", shops: 66, percentage: 7, fill: "bg-slate-500" },
];

const shopHeadings = ["Shop Name", "Owner", "Plan", "Registration", "Status"];

// Shop status -> StatusBadge tone + icon
const shopStatus = {
  Active: { tone: "green", icon: CheckCircle2 },
  Pending: { tone: "amber", icon: Clock3 },
  Suspended: { tone: "red", icon: XCircle },
};

// Activity type -> tone from common.jsx
const activityTone = {
  success: "green",
  info: "blue",
  warning: "amber",
};

// Shared spacing for the content area under a PanelHeading
const panelBody = "px-[17px] pb-[17px] min-[701px]:px-5 min-[701px]:pb-5";

const linkButton =
  "inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[11px] font-semibold text-blue-600 hover:text-blue-700";

/* ---------- Small components ---------- */

function ShopStatusBadge({ status }) {
  const { tone, icon: Icon } = shopStatus[status] || {
    tone: "slate",
    icon: null,
  };

  return (
    <StatusBadge tone={tone}>
      {Icon && <Icon size={13} className="mr-[5px]" />}
      {status}
    </StatusBadge>
  );
}

function StatCard({ item }) {
  const Icon = item.icon;

  return (
    <div className="min-w-0 rounded-[11px] border border-slate-200 bg-white p-[19px]">
      <div className="flex items-center justify-between">
        <div className="flex size-[42px] items-center justify-center rounded-[9px] bg-blue-50 text-blue-600">
          <Icon size={21} />
        </div>

        <button
          type="button"
          aria-label="More options"
          className="cursor-pointer border-0 bg-transparent text-slate-400 hover:text-slate-600"
        >
          <MoreHorizontal size={19} />
        </button>
      </div>

      <p className="mt-[17px] mb-[7px] text-xs text-slate-500">{item.title}</p>

      <h2 className="text-[23px] font-bold [overflow-wrap:anywhere] text-slate-800">
        {item.value}
      </h2>

      <div className="mt-[13px] flex flex-wrap items-center gap-[7px]">
        {item.change && (
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
            item.positive ? "text-green-600" : "text-red-600"
          }`}
        >
          {item.positive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
          {item.change}
        </span>
        )}
        <span className="text-[10px] text-slate-400">{item.description}</span>
      </div>
    </div>
  );
}

function RevenueChart() {
  return (
    <section className={panelClass}>
      <PanelHeading
        title="Revenue Overview"
        subtitle="Monthly platform revenue performance"
      >
        <select
          defaultValue="2026"
          aria-label="Revenue year"
          className="h-9 cursor-pointer rounded-[7px] border border-slate-300 bg-white px-2.5 text-[11px] text-slate-600 outline-none focus:border-blue-600"
        >
          <option value="2026">2026</option>
          <option value="2025">2025</option>
        </select>
      </PanelHeading>

      <div className={panelBody}>
        <div className="mb-5 flex items-center gap-3">
          <h2 className="text-2xl font-bold text-slate-800">₹4,85,600</h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-600">
            <TrendingUp size={14} />
            14.5%
          </span>
        </div>

        <div className="flex h-[180px] gap-3 min-[601px]:h-[210px]">
          <div className="flex flex-col justify-between pb-[22px] text-[8px] text-slate-400 min-[601px]:text-[10px]">
            {yAxisLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>

          <div className="relative flex min-w-0 flex-1">
            <div className="absolute inset-x-0 top-0 bottom-[22px] flex flex-col justify-between">
              {yAxisLabels.map((label) => (
                <span key={label} className="border-t border-dashed border-slate-200" />
              ))}
            </div>

            <div className="relative z-[1] flex h-[calc(100%-22px)] w-full items-end justify-between gap-[5px]">
              {monthlyRevenue.map((item) => (
                <div
                  key={item.month}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-[7px]"
                >
                  <div
                    className="min-h-1 w-[min(70%,24px)] rounded-t-[4px] bg-blue-600 transition-colors duration-200 hover:bg-steel"
                    style={{ height: `${item.amount}%` }}
                    title={`${item.month}: ${item.amount}%`}
                  />
                  <span className="text-[8px] text-slate-400 min-[601px]:text-[9px]">
                    {item.month}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function SubscriptionSummary() {
  return (
    <section className={panelClass}>
      <PanelHeading
        title="Subscription Overview"
        subtitle="Active shops by subscription plan"
      >
        <CreditCard size={20} className="text-blue-600" />
      </PanelHeading>

      <div className={panelBody}>
        <div className="mb-[25px] flex items-baseline gap-2.5">
          <h2 className="text-[30px] font-bold text-slate-800">986</h2>
          <span className="text-[11px] text-slate-500">Active subscriptions</span>
        </div>

        <div className="flex flex-col gap-5">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className="grid grid-cols-[75px_minmax(0,1fr)_35px] items-center gap-3"
            >
              <div>
                <strong className="block text-[11px] text-slate-800">
                  {plan.name}
                </strong>
                <span className="mt-1 block text-[10px] text-slate-400">
                  {plan.shops} shops
                </span>
              </div>

              <div className="h-[7px] overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${plan.fill}`}
                  style={{ width: `${plan.percentage}%` }}
                />
              </div>

              <strong className="text-right text-[11px] text-slate-800">
                {plan.percentage}%
              </strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Page ---------- */

export default function SuperAdminDashboard() {
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const [methodFilter, setMethodFilter] = useState("all");

  const payments = initialTransactions.filter(
    (item) =>
      item.status === "Successful" &&
      (methodFilter === "all" || item.method === methodFilter) &&
      inDateRange(item.date, dateFilter)
  );
  const shownShops = recentShops.filter((shop) =>
    inDateRange(new Date(shop.date).toLocaleDateString("en-CA"), dateFilter)
  );
  const [subscriptions] = useStored("subscriptions", initialSubscriptions);
  const activeCount = subscriptions.filter(
    (item) =>
      ["Active", "Trial"].includes(item.status) &&
      inDateRange(item.startDate, dateFilter)
  ).length;
  const collected = payments.reduce((total, item) => total + item.amount, 0);

  const values = [
    shownShops.length,
    new Set(shownShops.map((shop) => shop.owner)).size,
    activeCount,
    `₹${collected.toLocaleString("en-IN")}`,
  ];
  const cards = stats.map((item, index) => ({
    ...item,
    value: values[index],
    change: null,
    description: dateFilter.range === "all" ? "All records" : "Selected dates",
  }));
  const navigate = useNavigate();

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Platform Dashboard"
        subtitle="Monitor your platform performance and activity."
      >
        <button type="button" className={btnSecondary}>
          <CalendarDays size={16} />
          December 2026
        </button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2.5">
        <DateFilter value={dateFilter} onChange={setDateFilter} />
        <PaymentMethodFilter value={methodFilter} onChange={setMethodFilter} />
      </div>

      {/* WELCOME BANNER */}

      <div className="flex items-center justify-between gap-5 rounded-xl bg-steel p-5 text-white min-[601px]:px-7 min-[601px]:py-[25px]">
        <div>
          <span className="text-[10px] font-bold tracking-[1.3px] text-gold">
            SUPER ADMINISTRATION
          </span>
          <h2 className="mt-2.5 mb-[7px] text-[17px] font-bold min-[601px]:text-[21px]">
            Welcome to your platform dashboard
          </h2>
          <p className="text-xs text-slate-300">
            Here is an overview of your shops, subscriptions and platform
            revenue.
          </p>
        </div>

        <div className="hidden size-[75px] shrink-0 items-center justify-center rounded-[15px] border border-white/15 bg-white/10 text-gold min-[601px]:flex">
          <Activity size={43} />
        </div>
      </div>

      {/* STATS */}

      <div className="grid grid-cols-1 gap-3 min-[601px]:grid-cols-2 min-[601px]:gap-4 min-[1101px]:grid-cols-4">
        {cards.map((item) => (
          <StatCard item={item} key={item.title} />
        ))}
      </div>

      {/* CHART + SUBSCRIPTIONS */}

      <div className="grid grid-cols-1 gap-[18px] min-[1101px]:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <RevenueChart />
        <SubscriptionSummary />
      </div>

      {/* RECENT SHOPS + ACTIVITY */}

      <div className="grid grid-cols-1 gap-[18px] min-[1101px]:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <section className={`${panelClass} min-w-0`}>
          <PanelHeading
            title="Recently Registered Shops"
            subtitle="Latest businesses registered on the platform"
          >
            <button
              type="button"
              className={linkButton}
              onClick={() => navigate("/shops")}
            >
              View all <ArrowUpRight size={15} />
            </button>
          </PanelHeading>

          <TableWrap minWidth={560} headings={shopHeadings}>
            {shownShops.map((shop) => (
              <tr key={shop.name} className={rowClass}>
                <td className={`${tdClass} font-semibold text-slate-800`}>
                  {shop.name}
                </td>
                <td className={`${tdClass} text-slate-600`}>{shop.owner}</td>
                <td className={tdClass}>
                  <StatusBadge tone="blue">{shop.plan}</StatusBadge>
                </td>
                <td className={`${tdClass} text-slate-600`}>{shop.date}</td>
                <td className={tdClass}>
                  <ShopStatusBadge status={shop.status} />
                </td>
              </tr>
            ))}
          </TableWrap>
        </section>

        <section className={`${panelClass} min-w-0`}>
          <PanelHeading
            title="Recent Activity"
            subtitle="Latest platform events"
          >
            <Activity size={19} className="text-blue-600" />
          </PanelHeading>

          <div className={panelBody}>
            <div className="flex flex-col">
              {activities.map((activity) => {
                const Icon = activity.icon;

                return (
                  <div
                    key={activity.title}
                    className="flex items-start gap-3 border-b border-slate-100 py-3.5 first:pt-0"
                  >
                    <div
                      className={`flex size-[34px] shrink-0 items-center justify-center rounded-lg ${
                        summaryTones[activityTone[activity.type]]
                      }`}
                    >
                      <Icon size={17} />
                    </div>

                    <div className="min-w-0">
                      <strong className="text-[11px] text-slate-800">
                        {activity.title}
                      </strong>
                      <p className="my-[5px] text-[10px] leading-normal text-slate-500">
                        {activity.description}
                      </p>
                      <span className="text-[9px] text-slate-400">
                        {activity.time}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className={`${linkButton} mt-[15px]`}
              onClick={() => navigate("/activity")}
            >
              View activity history <ArrowUpRight size={15} />
            </button>
          </div>
        </section>
      </div>

      {/* FOOTER */}

      <div className="flex flex-col justify-between gap-3 text-[10px] text-slate-400 min-[601px]:flex-row">
        <span>Platform Administration</span>
        <span>Demo dashboard data. Backend integration pending.</span>
      </div>
    </div>
  );
}