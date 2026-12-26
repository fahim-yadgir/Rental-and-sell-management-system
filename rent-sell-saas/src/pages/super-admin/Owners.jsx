import { useMemo, useState } from "react";
import {
  Users,
  Plus,
  Eye,
  Pencil,
  Trash2,
  Ban,
  CheckCircle,
  Clock,
  Download,
  Store,
  Mail,
  Phone,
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
import { useStored } from "../../data/store";
import { defaultSettings, initialStaff } from "../../data/sampleData";
import { getCurrentPlan, getStaffLimit } from "../../utils/permissions";

export const initialOwners = [
  {
    id: "OWN-1001",
    name: "Rahul Sharma",
    email: "rahul@example.com",
    phone: "9876543210",
    shop: "Shree Electronics",
    plan: "Pro",
    status: "Active",
    joined: "2026-12-20",
  },
  {
    id: "OWN-1002",
    name: "Amit Patil",
    email: "amit@example.com",
    phone: "9876543211",
    shop: "Modern Furniture",
    plan: "Plus",
    status: "Active",
    joined: "2026-12-19",
  },
  {
    id: "OWN-1003",
    name: "Sameer Khan",
    email: "sameer@example.com",
    phone: "9876543212",
    shop: "Royal Event Rentals",
    plan: "Business",
    status: "Pending",
    joined: "2026-12-18",
  },
  {
    id: "OWN-1004",
    name: "Vishal Deshmukh",
    email: "vishal@example.com",
    phone: "9876543213",
    shop: "Tech Equipment Hub",
    plan: "Basic",
    status: "Active",
    joined: "2026-12-17",
  },
  {
    id: "OWN-1005",
    name: "Rohit Jadhav",
    email: "rohit@example.com",
    phone: "9876543214",
    shop: "City Construction Tools",
    plan: "Plus",
    status: "Suspended",
    joined: "2026-12-15",
  },
];

const emptyOwner = {
  name: "",
  email: "",
  phone: "",
  shop: "",
  plan: "Basic",
  status: "Active",
};

const plans = ["Basic", "Plus", "Pro", "Business"];
const statuses = ["Active", "Pending", "Suspended"];

const tableHeadings = [
  "Owner",
  "Contact Details",
  "Shop",
  "Plan",
  "Joined Date",
  "Status",
  "Actions",
];

// Value -> StatusBadge tone (see common.jsx)
const planTone = { Basic: "slate", Plus: "blue", Pro: "green", Business: "amber" };
const statusTone = { Active: "green", Pending: "amber", Suspended: "red" };

export default function Owners() {
  const [owners, setOwners] = useStored("owners", initialOwners);
  const [staff] = useStored("staff", initialStaff);
  const [settings] = useStored("settings", defaultSettings);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [modal, setModal] = useState("");
  const [selectedOwner, setSelectedOwner] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyOwner);

  const setField = (field) => (event) =>
    setForm((previous) => ({ ...previous, [field]: event.target.value }));

  const filteredOwners = useMemo(() => {
    const term = search.toLowerCase();

    return owners.filter((owner) => {
      const matchesSearch =
        owner.name.toLowerCase().includes(term) ||
        owner.email.toLowerCase().includes(term) ||
        owner.shop.toLowerCase().includes(term) ||
        owner.id.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "All" || owner.status === statusFilter;

      const matchesPlan = planFilter === "All" || owner.plan === planFilter;

      return matchesSearch && matchesStatus && matchesPlan;
    });
  }, [owners, search, statusFilter, planFilter]);

  const countByStatus = (status) =>
    owners.filter((owner) => owner.status === status).length;

  const closeModal = () => setModal("");

  const openAddModal = () => {
    setForm(emptyOwner);
    setEditingId(null);
    setModal("form");
  };

  const openEditModal = (owner) => {
    setForm({
      name: owner.name,
      email: owner.email,
      phone: owner.phone,
      shop: owner.shop,
      plan: owner.plan,
      status: owner.status,
    });
    setEditingId(owner.id);
    setModal("form");
  };

  const openDetails = (owner) => {
    setSelectedOwner(owner);
    setModal("details");
  };

  const saveOwner = (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.email.trim()) {
      alert("Please fill in the required fields.");
      return;
    }

    if (editingId) {
      setOwners((previous) =>
        previous.map((owner) =>
          owner.id === editingId ? { ...owner, ...form } : owner
        )
      );
    } else {
      const newOwner = {
        ...form,
        id: `OWN-${Date.now().toString().slice(-6)}`,
        joined: new Date().toISOString().slice(0, 10),
      };

      setOwners((previous) => [newOwner, ...previous]);
    }

    closeModal();
  };

  const toggleStatus = (owner) => {
    const nextStatus = owner.status === "Active" ? "Suspended" : "Active";

    setOwners((previous) =>
      previous.map((item) =>
        item.id === owner.id ? { ...item, status: nextStatus } : item
      )
    );
  };

  const deleteOwner = (owner) => {
    if (!window.confirm(`Delete ${owner.name} from this demo list?`)) return;

    setOwners((previous) => previous.filter((item) => item.id !== owner.id));
    closeModal();
  };

  const exportCSV = () => {
    const headers = [
      "Owner ID",
      "Owner Name",
      "Email",
      "Phone",
      "Shop",
      "Plan",
      "Status",
      "Joined",
    ];

    const rows = filteredOwners.map((owner) => [
      owner.id,
      owner.name,
      owner.email,
      owner.phone,
      owner.shop,
      owner.plan,
      owner.status,
      owner.joined,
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
    link.download = "platform-owners.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  // Staff records exist only for the shop that uses this browser
  const staffSummary = (shop) => {
    const limit = getStaffLimit(getCurrentPlan(shop));
    const isThisShop =
      shop.trim().toLowerCase() === settings.business.name.trim().toLowerCase();

    if (!isThisShop) return `Count not available (limit ${limit})`;

    const active = staff.filter((member) => member.status === "Active").length;
    return `${active} active of ${limit} allowed (${staff.length} total)`;
  };

  const detailRows = selectedOwner
    ? [
        ["Email Address", selectedOwner.email],
        ["Phone Number", selectedOwner.phone],
        ["Shop Name", selectedOwner.shop],
        ["Subscription Plan", selectedOwner.plan],
        ["Staff", staffSummary(selectedOwner.shop)],
        ["Registration Date", selectedOwner.joined],
        ["Account Status", selectedOwner.status],
      ]
    : [];

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Owner Accounts"
        subtitle="Manage shop owners and their platform accounts."
      >
        <button type="button" className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export CSV
        </button>

        <button type="button" className={btnPrimary} onClick={openAddModal}>
          <Plus size={17} />
          Add Owner
        </button>
      </PageHeader>

      {/* STATS */}

      <SummaryGrid>
        <SummaryCard
          icon={Users}
          tone="blue"
          label="Total Owners"
          value={owners.length}
        />
        <SummaryCard
          icon={CheckCircle}
          tone="green"
          label="Active Owners"
          value={countByStatus("Active")}
        />
        <SummaryCard
          icon={Clock}
          tone="amber"
          label="Pending Owners"
          value={countByStatus("Pending")}
        />
        <SummaryCard
          icon={Ban}
          tone="red"
          label="Suspended Owners"
          value={countByStatus("Suspended")}
        />
      </SummaryGrid>

      {/* OWNERS TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="Registered Owners"
          subtitle={`${filteredOwners.length} owners found`}
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search owner, email, shop..."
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

        <TableWrap minWidth={980} headings={tableHeadings}>
          {filteredOwners.length > 0 ? (
            filteredOwners.map((owner) => (
              <tr key={owner.id} className={rowClass}>
                <td className={tdClass}>
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[13px] font-bold text-blue-600">
                      {owner.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <strong className="block text-xs text-slate-800">
                        {owner.name}
                      </strong>
                      <span className="text-[10px] text-slate-400">
                        {owner.id}
                      </span>
                    </div>
                  </div>
                </td>

                <td className={tdClass}>
                  <div className="flex flex-col gap-1.5 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={13} />
                      {owner.email}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={13} />
                      {owner.phone}
                    </span>
                  </div>
                </td>

                <td className={tdClass}>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Store size={14} className="text-slate-400" />
                    {owner.shop}
                  </span>
                </td>

                <td className={tdClass}>
                  <StatusBadge tone={planTone[owner.plan] || "slate"}>
                    {owner.plan}
                  </StatusBadge>
                </td>

                <td className={`${tdClass} text-slate-600`}>{owner.joined}</td>

                <td className={tdClass}>
                  <StatusBadge tone={statusTone[owner.status] || "slate"}>
                    {owner.status}
                  </StatusBadge>
                </td>

                <td className={tdClass}>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className={iconButtonHover}
                      title="View details"
                      onClick={() => openDetails(owner)}
                    >
                      <Eye size={16} />
                    </button>

                    <button
                      type="button"
                      className={iconButtonHover}
                      title="Edit owner"
                      onClick={() => openEditModal(owner)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      className={iconButtonHover}
                      title={
                        owner.status === "Active"
                          ? "Suspend owner"
                          : "Activate owner"
                      }
                      onClick={() => toggleStatus(owner)}
                    >
                      {owner.status === "Active" ? (
                        <Ban size={15} />
                      ) : (
                        <CheckCircle size={15} />
                      )}
                    </button>

                    <button
                      type="button"
                      className={iconButtonDanger}
                      title="Delete owner"
                      onClick={() => deleteOwner(owner)}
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
                No owners found.
              </td>
            </tr>
          )}
        </TableWrap>
      </section>

      {/* ADD / EDIT MODAL */}

      {modal === "form" && (
        <Modal
          title={editingId ? "Edit Owner" : "Add Owner"}
          subtitle="Enter owner account information."
          size="lg"
          closeOnBackdrop={false}
          onClose={closeModal}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={saveOwner}
          >
            <FormGroup label="Owner Name *">
              <input
                required
                value={form.name}
                onChange={setField("name")}
                placeholder="Enter owner name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Email Address *">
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

            <FormGroup label="Shop Name">
              <input
                value={form.shop}
                onChange={setField("shop")}
                placeholder="Enter shop name"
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

            <FormGroup label="Account Status">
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
              submitLabel={editingId ? "Save Changes" : "Create Owner"}
            />
          </form>
        </Modal>
      )}

      {/* DETAILS MODAL */}

      {modal === "details" && selectedOwner && (
        <Modal
          title="Owner Details"
          subtitle="Owner account information."
          size="lg"
          onClose={closeModal}
        >
          <div className="mb-4 flex items-center gap-3.5">
            <div className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-600">
              {selectedOwner.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-800">
                {selectedOwner.name}
              </h3>
              <span className="text-xs text-slate-400">{selectedOwner.id}</span>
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
              onClick={() => openEditModal(selectedOwner)}
            >
              <Pencil size={15} />
              Edit Owner
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}