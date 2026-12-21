import { useMemo, useState } from "react";
import {
  Users, UserPlus, Download, Edit, Trash2, Eye, Phone, Mail,
  ShieldCheck, UserCheck, UserX, Clock, CalendarDays, LockKeyhole,
  Check, Crown,
} from "lucide-react";
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { contactMessage } from "../../data/messages";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import { btnPrimary, btnSecondary, formInput } from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import {
  PageHeader, SearchBox, StatusBadge, SummaryCard, Toast, TableWrap,
  footerClass, iconButtonDanger, iconButtonHover, pageStack, panelClass,
  rowClass, selectClass, tdClass, toolbarClass,
} from "../../components/ui/common";
import { useStored } from "../../data/store";
import { initialStaff } from "../../data/sampleData";
import {
  ACTION_LABELS, emptyStaffPermissions, getCurrentPlan, getStaffLimit,
  STAFF_MODULES,
} from "../../utils/permissions";

const emptyForm = { name: "", email: "", phone: "", password: "", permissions: emptyStaffPermissions() };

function normalisePermissions(permissions) {
  const defaults = emptyStaffPermissions();
  if (!permissions) return defaults;
  Object.keys(defaults).forEach((module) => {
    defaults[module] = { ...defaults[module], ...(permissions[module] || {}) };
  });
  return defaults;
}

export default function Staff() {
  const [staff, setStaff] = useStored("staff", initialStaff);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [showDetails, setShowDetails] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [toast, setToast] = useState("");
  const [share, setShare] = useState(null);

  const plan = getCurrentPlan();
  const staffLimit = getStaffLimit(plan);
  const activeCount = staff.filter((member) => member.status === "Active").length;
  const inactiveCount = staff.length - activeCount;
  const seatsRemaining = Math.max(0, staffLimit - activeCount);

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const filteredStaff = useMemo(() => staff.filter((member) => {
    const query = search.toLowerCase();
    const matchesSearch = (member.name || "").toLowerCase().includes(query) ||
      (member.email || "").toLowerCase().includes(query) ||
      (member.phone || "").includes(search);
    return matchesSearch && (statusFilter === "All" || member.status === statusFilter);
  }), [staff, search, statusFilter]);

  const openAddModal = () => {
    if (activeCount >= staffLimit) {
      showToast(`${plan} plan allows up to ${staffLimit} active staff accounts. Upgrade your plan to add more.`);
      return;
    }
    setEditingStaff(null);
    setForm({ ...emptyForm, permissions: emptyStaffPermissions() });
    setShowModal(true);
  };

  const openEditModal = (member) => {
    setEditingStaff(member);
    setForm({
      name: member.name || "",
      email: member.email || "",
      phone: member.phone || "",
      password: "",
      permissions: normalisePermissions(member.permissions),
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingStaff(null);
    setForm(emptyForm);
  };

  const togglePermission = (module, action) => {
    setForm((current) => {
      const next = normalisePermissions(current.permissions);
      next[module][action] = !next[module][action];
      // A module cannot be created or edited unless it can also be viewed.
      if (action !== "view" && next[module][action]) next[module].view = true;
      if (action === "view" && !next[module].view) {
        Object.keys(next[module]).forEach((key) => { if (key !== "view") next[module][key] = false; });
      }
      return { ...current, permissions: next };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      showToast("Please fill all required fields.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      showToast("Please enter a valid email address.");
      return;
    }
    if (!/^\d{10}$/.test(form.phone)) {
      showToast("Enter a valid 10-digit phone number.");
      return;
    }
    const duplicateEmail = staff.some((member) =>
      member.email?.toLowerCase() === form.email.trim().toLowerCase() && member.id !== editingStaff?.id
    );
    if (duplicateEmail) {
      showToast("This email address is already registered.");
      return;
    }

    if (!editingStaff && !form.password.trim()) {
      showToast("Enter a temporary password for the staff account.");
      return;
    }
    if (!editingStaff && activeCount >= staffLimit) {
      showToast(`Your ${plan} plan has reached its ${staffLimit}-staff limit.`);
      return;
    }
    if (!(await askConfirm(editingStaff ? "Save staff details and permission changes?" : "Create this staff account?"))) return;

    const common = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      permissions: normalisePermissions(form.permissions),
    };
    if (editingStaff) {
      setStaff((previous) => previous.map((member) => member.id === editingStaff.id
        ? { ...member, ...common, ...(form.password.trim() ? { password: form.password } : {}) }
        : member));
      setShare(contactMessage(form, "staff"));
      showToast("Staff details and permissions updated.");
    } else {
      const newMember = {
        id: `STF-${Date.now()}`,
        ...common,
        password: form.password,
        role: "Staff",
        status: "Active",
        joined: new Date().toISOString().slice(0, 10),
        lastActive: "Never",
      };
      setStaff((previous) => [newMember, ...previous]);
      setShare(contactMessage(form, "staff"));
      showToast("Staff account created with assigned permissions.");
    }
    closeModal();
  };

  const toggleStatus = async (member) => {
    const nextStatus = member.status === "Active" ? "Inactive" : "Active";
    if (nextStatus === "Active" && activeCount >= staffLimit) {
      showToast(`Your ${plan} plan allows ${staffLimit} active staff accounts. Deactivate another account or upgrade your plan.`);
      return;
    }
    if (!(await askConfirm(`Change ${member.name} to ${nextStatus}?`))) return;
    setStaff((previous) => previous.map((item) => item.id === member.id ? { ...item, status: nextStatus } : item));
    showToast(`${member.name} account ${nextStatus.toLowerCase()}.`);
  };

  const deleteStaff = async (member) => {
    if (!(await askConfirm(`Are you sure you want to remove ${member.name}?`))) return;
    setStaff((previous) => previous.filter((item) => item.id !== member.id));
    if (showDetails?.id === member.id) setShowDetails(null);
    showToast("Staff member removed.");
  };

  const exportCSV = () => {
    const headers = ["Name", "Email", "Phone", "Role", "Status", "Joined Date", "Last Active"];
    const rows = filteredStaff.map((member) => [member.name, member.email, member.phone, member.role, member.status, member.joined, member.lastActive]);
    const csv = [headers, ...rows].map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "staff-list.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const statusTone = { Active: "green", Inactive: "slate" };

  return (
    <div className={pageStack}>
      <Toast message={toast} />
      <PageHeader title="Staff Management" subtitle="Create staff accounts and control what each employee can access.">
        <button className={btnSecondary} onClick={exportCSV}><Download size={16} /> Export</button>
        <button className={btnPrimary} onClick={openAddModal}><UserPlus size={17} /> Add Staff</button>
      </PageHeader>

      <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-white text-blue-600"><Crown size={20} /></div>
            <div>
              <p className="text-[10px] font-bold tracking-[1.2px] text-blue-600">CURRENT SUBSCRIPTION</p>
              <h3 className="text-base font-bold text-slate-800">{plan} Plan</h3>
            </div>
          </div>
          <StatusBadge tone={seatsRemaining === 0 ? "amber" : "green"}>{seatsRemaining} seats available</StatusBadge>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
          <span>Active staff accounts</span><strong>{activeCount} / {staffLimit}</strong>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
          <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.min(100, (activeCount / staffLimit) * 100)}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Basic: 2 · Plus: 5 · Pro: 10 · Business: 25 active staff accounts.</p>
        {seatsRemaining === 0 && <p className="mt-2 text-xs font-semibold text-amber-700">You have reached your plan limit. Upgrade your subscription to add more staff.</p>}
      </section>

      <div className="grid grid-cols-1 gap-2.5 min-[701px]:grid-cols-3 min-[701px]:gap-4">
        <SummaryCard icon={Users} tone="blue" label="Total Staff" value={staff.length} />
        <SummaryCard icon={UserCheck} tone="green" label="Active Staff" value={activeCount} />
        <SummaryCard icon={UserX} tone="slate" label="Inactive Staff" value={inactiveCount} />
      </div>

      <section className={panelClass}>
        <div className={`${toolbarClass} border-t-0`}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search by name, email or phone..." />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={selectClass}>
            <option value="All">All Staff</option><option value="Active">Active</option><option value="Inactive">Inactive</option>
          </select>
        </div>
        <TableWrap minWidth={900} headings={["Staff Member", "Contact", "Role", "Joined Date", "Last Active", "Status", "Actions"]}>
          {filteredStaff.length ? filteredStaff.map((member) => (
            <tr key={member.id} className={rowClass}>
              <td className={tdClass}><div className="flex items-center gap-3"><div className="flex size-[37px] shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">{member.name?.charAt(0)?.toUpperCase()}</div><div className="flex flex-col gap-[3px]"><strong className="text-[13px] font-semibold text-slate-800">{member.name}</strong><small className="text-[11px] text-slate-400">{member.email}</small></div></div></td>
              <td className={`${tdClass} text-slate-600`}><span className="inline-flex items-center gap-1.5">{member.phone}<WhatsAppButton phone={member.phone} message={`Hello ${member.name},`} /></span></td>
              <td className={tdClass}><StatusBadge tone="blue">{member.role || "Staff"}</StatusBadge></td>
              <td className={`${tdClass} text-slate-600`}>{member.joined || "—"}</td>
              <td className={`${tdClass} text-slate-600`}>{member.lastActive || "Never"}</td>
              <td className={tdClass}><StatusBadge tone={statusTone[member.status] || "slate"}>{member.status}</StatusBadge></td>
              <td className={tdClass}><div className="flex items-center gap-[5px]"><button title="View details" className={iconButtonHover} onClick={() => setShowDetails(member)}><Eye size={16} /></button><button title="Edit staff and permissions" className={iconButtonHover} onClick={() => openEditModal(member)}><Edit size={16} /></button><button title={member.status === "Active" ? "Deactivate account" : "Activate account"} className={iconButtonHover} onClick={() => toggleStatus(member)}>{member.status === "Active" ? <UserX size={16} /> : <UserCheck size={16} />}</button><button title="Remove staff" className={iconButtonDanger} onClick={() => deleteStaff(member)}><Trash2 size={16} /></button></div></td>
            </tr>
          )) : <tr><td colSpan="7" className="px-[15px] py-10 text-center text-xs text-slate-400">No staff members found.</td></tr>}
        </TableWrap>
        <div className={footerClass}>Showing {filteredStaff.length} of {staff.length} staff members</div>
      </section>

      {showModal && <Modal title={editingStaff ? "Edit Staff Member" : "Add Staff Member"} subtitle="Enter staff details and assign module-level permissions." closeOnBackdrop={false} onClose={closeModal}>
        <form className="grid grid-cols-1 gap-4" onSubmit={handleSubmit}>
          <FormGroup label="Full Name *"><input required type="text" maxLength={60} placeholder="Enter full name" value={form.name} onChange={setField("name")} className={formInput} /></FormGroup>
          <FormGroup label="Email Address *"><input required type="email" maxLength={80} placeholder="Enter email address" value={form.email} onChange={setField("email")} className={formInput} /></FormGroup>
          <FormGroup label="Phone Number *"><input required type="tel" maxLength={10} placeholder="10-digit phone number" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} className={formInput} /></FormGroup>
          {!editingStaff && <FormGroup label="Temporary Password *"><input required type="password" placeholder="Create temporary password" value={form.password} onChange={setField("password")} className={formInput} /><small className="text-[11px] text-slate-400">Demo frontend only. Store and verify credentials securely through your backend before production.</small></FormGroup>}
          {editingStaff && <FormGroup label="Reset Password (optional)"><input type="password" placeholder="Leave blank to keep current password" value={form.password} onChange={setField("password")} className={formInput} /></FormGroup>}

          <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-slate-600"><div className="flex items-center gap-2 font-semibold text-blue-700"><ShieldCheck size={16} /> Assign staff permissions</div><p className="mt-1">Choose View, Create and Edit access for each module. Delete and staff management remain Owner-only.</p></div>
          <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
            {STAFF_MODULES.map((module) => <div key={module.key} className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between"><strong className="text-xs font-bold text-slate-800">{module.label}</strong><span className="text-[10px] text-slate-400">{module.actions.length} permissions</span></div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                {module.actions.map((action) => <label key={action} className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-600"><input type="checkbox" checked={Boolean(form.permissions?.[module.key]?.[action])} onChange={() => togglePermission(module.key, action)} className="size-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />{ACTION_LABELS[action]}</label>)}
              </div>
            </div>)}
          </div>
          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end"><button type="button" className={`${btnSecondary} w-full min-[481px]:w-auto`} onClick={closeModal}>Cancel</button><button type="submit" className={`${btnPrimary} w-full min-[481px]:w-auto`}>{editingStaff ? "Save Changes" : "Create Staff"}</button></div>
        </form>
      </Modal>}

      {showDetails && <Modal title="Staff Details" subtitle="Employee account and assigned access." onClose={() => setShowDetails(null)}>
        <div className="mb-4 flex flex-col items-center gap-2 text-center"><div className="flex size-16 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-600">{showDetails.name?.charAt(0)?.toUpperCase()}</div><h3 className="text-[17px] font-bold text-slate-800">{showDetails.name}</h3><StatusBadge tone={statusTone[showDetails.status] || "slate"}>{showDetails.status}</StatusBadge></div>
        <div className="border-t border-slate-200">{[[Mail, "Email", showDetails.email], [Phone, "Phone", <span className="inline-flex items-center gap-1.5">{showDetails.phone}<WhatsAppButton phone={showDetails.phone} message={`Hello ${showDetails.name},`} /></span>], [ShieldCheck, "Role", showDetails.role], [CalendarDays, "Joined", showDetails.joined], [Clock, "Last Active", showDetails.lastActive]].map(([Icon, label, value]) => <div key={label} className="flex items-center gap-3 border-b border-slate-200 py-[13px]"><Icon size={17} className="shrink-0 text-slate-400" /><span className="text-[11px] text-slate-500">{label}</span><strong className="ml-auto text-right text-[13px] font-semibold text-slate-800">{value || "—"}</strong></div>)}</div>
        <div className="mt-4"><h4 className="mb-2 text-xs font-bold text-slate-800">Assigned permissions</h4><div className="space-y-2">{STAFF_MODULES.map((module) => { const allowed = Object.entries(normalisePermissions(showDetails.permissions)[module.key]).filter(([, enabled]) => enabled).map(([action]) => ACTION_LABELS[action]); return allowed.length ? <div key={module.key} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 text-xs"><span className="font-semibold text-slate-600">{module.label}</span><span className="text-right text-slate-500">{allowed.join(", ")}</span></div> : null; })}</div></div>
        <div className="mt-5 flex justify-end"><button className={btnPrimary} onClick={() => { setShowDetails(null); openEditModal(showDetails); }}><Edit size={15} /> Edit Staff & Permissions</button></div>
      </Modal>}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}
