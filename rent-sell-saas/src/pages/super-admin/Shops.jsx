import { initialStaff } from "../../data/sampleData";
import { useEffect, useMemo, useState } from "react";
import { useStored } from "../../data/store";
import { assignPlan, planOf } from "../../data/assignPlan";
import { useAuth } from "../../context/AuthContext";
import ServerShops from "./ServerShops";
import { defaultSettings } from "../../data/sampleData";
import { initialSubscriptions } from "../../data/plans";
import { getCurrentPlan } from "../../utils/permissions";
import {
  Store,
  Plus,
  Eye,
  Pencil,
  Trash2,
  Ban,
  CheckCircle,
  Clock,
  Download,
  Users,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import {
  PageHeader,
  SummaryGrid,
  SummaryCard,
  PanelHeading,
  SearchBox,
  TableWrap,
  StatusBadge,
  FormActions,
  pageStack,
  panelClass,
  toolbarClass,
  selectClass,
  rowClass,
  tdClass,
  iconButtonHover,
  iconButtonDanger,
} from "../../components/ui/common";

export const initialShops = [
  {
    id: "SHOP-1001",
    name: "Shree Electronics",
    owner: "Rahul Sharma",
    email: "rahul@example.com",
    phone: "9876543210",
    category: "Electronics",
    plan: "Pro",
    status: "Active",
    joined: "2026-12-20",
    staff: 5,
  },
  {
    id: "SHOP-1002",
    name: "Modern Furniture",
    owner: "Amit Patil",
    email: "amit@example.com",
    phone: "9876543211",
    category: "Furniture",
    plan: "Plus",
    status: "Active",
    joined: "2026-12-19",
    staff: 3,
  },
  {
    id: "SHOP-1003",
    name: "Royal Event Rentals",
    owner: "Sameer Khan",
    email: "sameer@example.com",
    phone: "9876543212",
    category: "Event Equipment",
    plan: "Business",
    status: "Pending",
    joined: "2026-12-18",
    staff: 7,
  },
  {
    id: "SHOP-1004",
    name: "Tech Equipment Hub",
    owner: "Vishal Deshmukh",
    email: "vishal@example.com",
    phone: "9876543213",
    category: "Technology",
    plan: "Basic",
    status: "Active",
    joined: "2026-12-17",
    staff: 2,
  },
  {
    id: "SHOP-1005",
    name: "City Construction Tools",
    owner: "Rohit Jadhav",
    email: "rohit@example.com",
    phone: "9876543214",
    category: "Construction",
    plan: "Plus",
    status: "Suspended",
    joined: "2026-12-15",
    staff: 4,
  },
  {
    id: "SHOP-1006",
    name: "Camera Rental Studio",
    owner: "Karan Mehta",
    email: "karan@example.com",
    phone: "9876543215",
    category: "Camera Equipment",
    plan: "Pro",
    status: "Active",
    joined: "2026-12-12",
    staff: 3,
  },
];

const emptyShop = {
  name: "",
  owner: "",
  email: "",
  phone: "",
  category: "",
  plan: "Basic",
  status: "Active",
  staff: 0,
};

const plans = ["Basic", "Plus", "Pro", "Business"];
const statuses = ["Active", "Pending", "Suspended"];

const tableHeadings = [
  "Shop",
  "Owner Details",
  "Category",
  "Plan",
  "Staff",
  "Joined Date",
  "Status",
  "Actions",
];

// Value -> StatusBadge tone (see common.jsx)
const planTone = { Basic: "slate", Plus: "blue", Pro: "green", Business: "amber" };
const statusTone = { Active: "green", Pending: "amber", Suspended: "red" };

export default function Shops() {
  const { user } = useAuth();
  // A signed-in Super Admin manages the shops on the backend
  return user?.server ? <ServerShops /> : <LocalShops />;
}

function LocalShops() {
  const [savedShops, setShops] = useStored("shops", initialShops);
  const [settings] = useStored("settings", defaultSettings);

  const [subscriptions, setSubscriptions] = useStored("subscriptions", initialSubscriptions);
  const shops = useMemo(
    () => savedShops.map((shop) => ({ ...shop, plan: planOf(subscriptions, shop.name, shop.plan) })),
    [savedShops, subscriptions]
  );

  // Active staff read from each shop's own list, not a typed-in number
  const staffCount = (shop) => {
    const isMain =
      shop.name.trim().toLowerCase() === settings.business.name.trim().toLowerCase();
    const prefix = isMain
      ? "rentsell:"
      : `rentsell:shop-${String(shop.email).toLowerCase().replace(/[^a-z0-9]/g, "_")}:`;
    let list = null;
    try {
      list = JSON.parse(localStorage.getItem(`${prefix}staff`));
    } catch {
      list = null;
    }
    // The first shop shows the sample staff until its list is first saved
    list = list ?? (isMain ? initialStaff : []);
    return list.filter((member) => member.status === "Active").length;
  };

  // Add shops that have a subscription, and the owner's shop from Settings
  useEffect(() => {
    const { business } = settings;
    // Owners saved on the earlier Owners page come first, as they have contact details
    let savedOwners = [];
    try {
      savedOwners = JSON.parse(localStorage.getItem("rentsell:owners")) ?? [];
    } catch {
      savedOwners = [];
    }
    const found = [
      ...savedOwners.map((o) => ({ name: String(o.shop ?? "").trim(), owner: o.name, email: o.email ?? "", phone: o.phone ?? "", plan: o.plan })),
      ...subscriptions.map((item) => ({ name: item.shop.trim(), owner: item.owner, plan: item.plan })),
    ];
    const ownName = business.name.trim();
    if (ownName && ownName !== defaultSettings.business.name) {
      found.push({ name: ownName, owner: business.owner, plan: getCurrentPlan(ownName), email: business.email, phone: business.phone });
    }

    setShops((previous) => {
      const names = new Set(previous.map((shop) => shop.name.toLowerCase()));
      const added = [];

      for (const shop of found) {
        const key = shop.name.toLowerCase();
        if (!shop.name || names.has(key)) continue;
        names.add(key);
        added.push({
          id: `SHOP-${Date.now()}-${added.length}`,
          email: "",
          phone: "",
          category: "Other",
          status: "Active",
          joined: new Date().toLocaleDateString("en-CA"),
          staff: 0,
          ...shop,
        });
      }

      return added.length ? [...added, ...previous] : previous;
    });
  }, [settings, subscriptions, setShops]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [modal, setModal] = useState("");
  const [selectedShop, setSelectedShop] = useState(null);
  const [form, setForm] = useState(emptyShop);
  const [editingId, setEditingId] = useState(null);

  const setField = (field) => (event) =>
    setForm((previous) => ({ ...previous, [field]: event.target.value }));

  const filteredShops = useMemo(() => {
    const searchText = search.toLowerCase();

    return shops.filter((shop) => {
      const matchesSearch =
        shop.name.toLowerCase().includes(searchText) ||
        shop.owner.toLowerCase().includes(searchText) ||
        shop.email.toLowerCase().includes(searchText) ||
        shop.id.toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "All" || shop.status === statusFilter;

      const matchesPlan = planFilter === "All" || shop.plan === planFilter;

      return matchesSearch && matchesStatus && matchesPlan;
    });
  }, [shops, search, statusFilter, planFilter]);

  const countByStatus = (status) =>
    shops.filter((shop) => shop.status === status).length;

  const closeModal = () => setModal("");

  const openAddModal = () => {
    setForm(emptyShop);
    setEditingId(null);
    setModal("form");
  };

  const openEditModal = (shop) => {
    setForm({
      name: shop.name,
      owner: shop.owner,
      email: shop.email,
      phone: shop.phone,
      category: shop.category,
      plan: shop.plan,
      status: shop.status,
      staff: shop.staff,
      staffLimit: shop.staffLimit ?? "",
    });
    setEditingId(shop.id);
    setModal("form");
  };

  const openDetails = (shop) => {
    setSelectedShop(shop);
    setModal("details");
  };

  const saveShop = (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.owner.trim() || !form.email.trim()) {
      alert("Please fill in the required fields.");
      return;
    }

    // The staff input gives a string; store it as a number.
    const values = { ...form, staff: Number(form.staff) || 0 };

    if (editingId) {
      setShops((previous) =>
        previous.map((shop) =>
          shop.id === editingId ? { ...shop, ...values } : shop
        )
      );
    } else {
      const newShop = {
        ...values,
        id: `SHOP-${Date.now().toString().slice(-6)}`,
        joined: new Date().toISOString().slice(0, 10),
      };

      setShops((previous) => [newShop, ...previous]);
    }

    const oldShop = shops.find((shop) => shop.id === editingId)?.name;
    setSubscriptions((previous) =>
      assignPlan(previous, { shop: values.name, oldShop, owner: values.owner, plan: values.plan })
    );

    closeModal();
  };

  const toggleStatus = (shop) => {
    const nextStatus = shop.status === "Active" ? "Suspended" : "Active";

    setShops((previous) =>
      previous.map((item) =>
        item.id === shop.id ? { ...item, status: nextStatus } : item
      )
    );

    closeModal();
  };

  const deleteShop = (shop) => {
    if (!window.confirm(`Delete ${shop.name} from this demo list?`)) return;

    setShops((previous) => previous.filter((item) => item.id !== shop.id));
    closeModal();
  };

  const exportCSV = () => {
    const headers = [
      "Shop ID",
      "Shop Name",
      "Owner",
      "Email",
      "Phone",
      "Category",
      "Plan",
      "Status",
      "Joined",
      "Staff",
    ];

    const rows = filteredShops.map((shop) => [
      shop.id,
      shop.name,
      shop.owner,
      shop.email,
      shop.phone,
      shop.category,
      shop.plan,
      shop.status,
      shop.joined,
      shop.staff,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "platform-shops.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const detailRows = selectedShop
    ? [
        ["Owner Name", selectedShop.owner],
        ["Email Address", selectedShop.email],
        ["Phone Number", selectedShop.phone],
        ["Business Category", selectedShop.category],
        ["Subscription Plan", selectedShop.plan],
        ["Staff Members", staffCount(selectedShop)],
        ["Staff Limit", selectedShop.staffLimit || "Plan limit"],
        ["Registration Date", selectedShop.joined],
        ["Current Status", selectedShop.status],
      ]
    : [];

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Shop Management"
        subtitle="Manage all registered businesses on your platform."
      >
        <button type="button" className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export CSV
        </button>

        <button type="button" className={btnPrimary} onClick={openAddModal}>
          <Plus size={17} />
          Add Shop
        </button>
      </PageHeader>

      {/* STATS */}

      <SummaryGrid>
        <SummaryCard
          icon={Store}
          tone="blue"
          label="Total Shops"
          value={shops.length}
        />
        <SummaryCard
          icon={CheckCircle}
          tone="green"
          label="Active Shops"
          value={countByStatus("Active")}
        />
        <SummaryCard
          icon={Clock}
          tone="amber"
          label="Pending Shops"
          value={countByStatus("Pending")}
        />
        <SummaryCard
          icon={Ban}
          tone="red"
          label="Suspended Shops"
          value={countByStatus("Suspended")}
        />
      </SummaryGrid>

      {/* SHOPS TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="Registered Shops"
          subtitle={`${filteredShops.length} shops found`}
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search shops, owners..."
            width={280}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Status</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            value={planFilter}
            onChange={(event) => setPlanFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Plans</option>
            {plans.map((plan) => (
              <option key={plan} value={plan}>
                {plan}
              </option>
            ))}
          </select>
        </div>

        <TableWrap minWidth={1000} headings={tableHeadings}>
          {filteredShops.length > 0 ? (
            filteredShops.map((shop) => (
              <tr key={shop.id} className={rowClass}>
                <td className={tdClass}>
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-blue-50 text-[13px] font-bold text-blue-600">
                      {shop.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <strong className="block text-xs text-slate-800">
                        {shop.name}
                      </strong>
                      <span className="text-[10px] text-slate-400">
                        {shop.id}
                      </span>
                    </div>
                  </div>
                </td>

                <td className={tdClass}>
                  <strong className="block text-xs text-slate-800">
                    {shop.owner}
                  </strong>
                  <span className="text-[11px] text-slate-500">
                    {shop.email}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {shop.phone || "No phone saved"}
                  </span>
                </td>

                <td className={`${tdClass} text-slate-600`}>{shop.category}</td>

                <td className={tdClass}>
                  <StatusBadge tone={planTone[shop.plan] || "slate"}>
                    {shop.plan}
                  </StatusBadge>
                </td>

                <td className={tdClass}>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Users size={14} className="text-slate-400" />
                    {staffCount(shop)}
                  </span>
                </td>

                <td className={`${tdClass} text-slate-600`}>{shop.joined}</td>

                <td className={tdClass}>
                  <StatusBadge tone={statusTone[shop.status] || "slate"}>
                    {shop.status}
                  </StatusBadge>
                </td>

                <td className={tdClass}>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className={iconButtonHover}
                      title="View details"
                      onClick={() => openDetails(shop)}
                    >
                      <Eye size={16} />
                    </button>

                    <button
                      type="button"
                      className={iconButtonHover}
                      title="Edit shop"
                      onClick={() => openEditModal(shop)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      className={iconButtonHover}
                      title={
                        shop.status === "Active" ? "Suspend shop" : "Activate shop"
                      }
                      onClick={() => toggleStatus(shop)}
                    >
                      {shop.status === "Active" ? (
                        <Ban size={15} />
                      ) : (
                        <CheckCircle size={15} />
                      )}
                    </button>

                    <button
                      type="button"
                      className={iconButtonDanger}
                      title="Delete shop"
                      onClick={() => deleteShop(shop)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={tableHeadings.length}
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No shops found matching your search.
              </td>
            </tr>
          )}
        </TableWrap>
      </section>

      {/* ADD / EDIT MODAL */}

      {modal === "form" && (
        <Modal
          title={editingId ? "Edit Shop" : "Add New Shop"}
          subtitle="Enter the business and owner details."
          size="lg"
          closeOnBackdrop={false}
          onClose={closeModal}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={saveShop}
          >
            <FormGroup label="Shop Name *">
              <input
                required
                value={form.name}
                onChange={setField("name")}
                placeholder="Enter shop name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Owner Name *">
              <input
                required
                value={form.owner}
                onChange={setField("owner")}
                placeholder="Enter owner name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Owner Email *">
              <input
                required
                type="email"
                value={form.email}
                onChange={setField("email")}
                placeholder="owner@example.com"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Phone Number">
              <input
                value={form.phone}
                onChange={setField("phone")}
                placeholder="Enter phone number"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Business Category">
              <input
                value={form.category}
                onChange={setField("category")}
                placeholder="Enter category"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Subscription Plan">
              <select
                value={form.plan}
                onChange={setField("plan")}
                className={formInput}
              >
                {plans.map((plan) => (
                  <option key={plan}>{plan}</option>
                ))}
              </select>
            </FormGroup>

            <FormGroup label="Staff Limit (empty = plan limit)">
              <input
                type="number"
                min="0"
                value={form.staffLimit ?? ""}
                onChange={setField("staffLimit")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Shop Status">
              <select
                value={form.status}
                onChange={setField("status")}
                className={formInput}
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </FormGroup>

            <FormActions
              onCancel={closeModal}
              submitLabel={editingId ? "Save Changes" : "Create Shop"}
            />
          </form>
        </Modal>
      )}

      {/* DETAILS MODAL */}

      {modal === "details" && selectedShop && (
        <Modal
          title="Shop Details"
          subtitle="Complete shop registration information."
          size="lg"
          onClose={closeModal}
        >
          <div className="mb-4 flex items-center gap-3.5">
            <div className="flex size-[52px] shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl font-bold text-blue-600">
              {selectedShop.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-800">
                {selectedShop.name}
              </h3>
              <span className="text-xs text-slate-400">{selectedShop.id}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {detailRows.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-1.5 border-b border-slate-200 py-[13px]"
              >
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="text-[13px] font-semibold [overflow-wrap:anywhere] text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              type="button"
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={closeModal}
            >
              Close
            </button>

            <button
              type="button"
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={() => openEditModal(selectedShop)}
            >
              <Pencil size={15} />
              Edit Shop
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}