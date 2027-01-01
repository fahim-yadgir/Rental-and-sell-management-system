import { isGmail } from "../../data/otp";
import { activeBranch } from "../../data/branches";
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { contactMessage } from "../../data/messages";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import {
  Users,
  UserPlus,
  Download,
  Edit,
  Trash2,
  Eye,
  Phone,
  Mail,
  ShieldCheck,
  UserCheck,
  UserX,
  Clock,
  CalendarDays,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import {
  SearchBox,
  StatusBadge,
  SummaryCard,
  Toast,
  TableWrap,
  footerClass,
  iconButtonDanger,
  iconButtonHover,
  pageStack,
  panelClass,
  rowClass,
  selectClass,
  tdClass,
} from "../../components/ui/common";
import { useStored } from "../../data/store";
import { useServerStaff } from "../../data/serverStaff";
import { STAFF_SCREENS, ACTION_LABELS, standardStaffPermissions, getCurrentPlan, getStaffLimit } from "../../utils/permissions";
import { initialStaff } from "../../data/sampleData";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  permissions: standardStaffPermissions(),
};

export default function Staff() {
  const [localStaff, setStaff] = useStored("staff", initialStaff);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [showDetails, setShowDetails] = useState(null);
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [toast, setToast] = useState("");
  const [share, setShare] = useState(null);
  // Signed-in owners manage staff on the backend
  const server = useServerStaff(setToast);
  const staff = server.active ? server.staff : localStaff;

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const filteredStaff = useMemo(() => {
    return staff.filter((member) => {
      const matchesSearch =
        member.name.toLowerCase().includes(search.toLowerCase()) ||
        member.email.toLowerCase().includes(search.toLowerCase()) ||
        member.phone.includes(search);

      const matchesStatus =
        statusFilter === "All" || member.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [staff, search, statusFilter]);

  const activeCount = staff.filter(
    (member) => member.status === "Active"
  ).length;

  const inactiveCount = staff.filter(
    (member) => member.status === "Inactive"
  ).length;

  // Only active accounts use a place in the plan
  const plan = getCurrentPlan();
  const staffLimit = getStaffLimit(plan);
  const limitReached = () => {
    // The server enforces its own plan limit
    if (server.active || activeCount < staffLimit) return false;
    showToast(`${plan} plan allows ${staffLimit} active staff. Deactivate one or ask the super admin to increase your limit.`);
    return true;
  };

  const openAddModal = () => {
    if (limitReached()) return;
    setEditingStaff(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (member) => {
    setEditingStaff(member);
    setForm({
      name: member.name,
      email: member.email,
      phone: member.phone,
      password: "",
      branchIds: member.branchIds,
      permissions: member.permissions ?? standardStaffPermissions(),
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingStaff(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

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

    const duplicateEmail = staff.some(
      (member) =>
        member.email.toLowerCase() === form.email.trim().toLowerCase() &&
        member.id !== editingStaff?.id
    );

    if (duplicateEmail) {
      showToast("This email address is already registered.");
      return;
    }

    if (server.active) {
      if (!(await askConfirm(editingStaff ? "Save changes to this staff member?" : "Add this staff member?"))) return;
      try {
        await server.save(form, editingStaff);
      } catch (error) {
        showToast(error.message);
        return;
      }
      setShare(contactMessage(form, "staff"));
      showToast("Staff member saved.");
      closeModal();
      return;
    }

    if (editingStaff) {
      if (!(await askConfirm("Save changes to this staff member?"))) return;

      setStaff((previous) =>
        previous.map((member) =>
          member.id === editingStaff.id
            ? {
                ...member,
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim(),
                permissions: form.permissions,
              }
            : member
        )
      );

      setShare(contactMessage(form, "staff"));
      showToast("Staff details updated successfully.");
    } else {
      if (limitReached()) return;

      if (!isGmail(form.email)) {
        showToast("Staff need a Gmail address to sign in.");
        return;
      }


      if (!(await askConfirm("Add this staff member?"))) return;

      const newMember = {
        id: Date.now(),
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        branchId: activeBranch(),
        permissions: form.permissions,
        role: "Staff",
        status: "Active",
        joined: new Date().toISOString().slice(0, 10),
        lastActive: "Never",
      };

      setStaff((previous) => [newMember, ...previous]);
      setShare(contactMessage(form, "staff"));
      showToast("Staff member added successfully.");
    }

    closeModal();
  };

  const toggleStatus = async (member) => {
    const newStatus =
      member.status === "Active" ? "Inactive" : "Active";

    if (newStatus === "Active" && limitReached()) return;

    if (!(await askConfirm(`Change ${member.name} to ${newStatus}?`))) return;

    if (server.active) {
      try {
        await server.setStatus(member, newStatus);
        showToast(`${member.name} account ${newStatus.toLowerCase()}.`);
      } catch (error) {
        showToast(error.message);
      }
      return;
    }

    setStaff((previous) =>
      previous.map((item) =>
        item.id === member.id
          ? { ...item, status: newStatus }
          : item
      )
    );

    showToast(
      `${member.name} account ${newStatus.toLowerCase()}.`
    );
  };

  const deleteStaff = async (member) => {
    const confirmed = await askConfirm(
      `Are you sure you want to remove ${member.name}?`
    );

    if (!confirmed) return;

    // The server keeps the record and switches the account off
    if (server.active) {
      try {
        await server.setStatus(member, "Inactive");
        setShowDetails(null);
        showToast("Staff account deactivated.");
      } catch (error) {
        showToast(error.message);
      }
      return;
    }

    setStaff((previous) =>
      previous.filter((item) => item.id !== member.id)
    );

    if (showDetails?.id === member.id) {
      setShowDetails(null);
    }

    showToast("Staff member removed.");
  };

  const exportCSV = () => {
    const headers = [
      "Name",
      "Email",
      "Phone",
      "Role",
      "Status",
      "Joined Date",
      "Last Active",
    ];

    const rows = filteredStaff.map((member) => [
      member.name,
      member.email,
      member.phone,
      member.role,
      member.status,
      member.joined,
      member.lastActive,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "staff-list.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const setField = (field) => (e) =>
    setForm((current) => ({ ...current, [field]: e.target.value }));

  const statusTone = { Active: "green", Inactive: "slate" };

  return (
    <div className={pageStack}>
      <Toast message={toast} />

      {/* HEADER */}

      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full md:w-auto md:min-w-[220px] md:flex-1">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search by name, email or phone..."
          />
        </div>
        <div className="bill-tools">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Status"
            className={`${selectClass} md:!w-[160px]`}
          >
            <option value="All">All Staff</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button className={btnSecondary} onClick={exportCSV} aria-label="Export CSV">
            <Download size={16} />
            <span className="btn-label">Export</span>
          </button>
          <button className={btnPrimary} onClick={openAddModal}>
            <UserPlus size={17} />
            <span>Add<span className="btn-label"> Staff</span></span>
          </button>
        </div>
      </div>

      {activeCount >= staffLimit && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          Staff limit reached: {activeCount} of {staffLimit}. Ask the super admin to increase your limit.
        </p>
      )}

      {/* SUMMARY CARDS */}

      <div className="compact-cards grid grid-cols-3 gap-2 staff-cards">
        <SummaryCard
          icon={Users}
          tone="blue"
          label="Total Staff"
          value={staff.length}
        />
        <SummaryCard
          icon={UserCheck}
          tone="green"
          label="Active Staff"
          value={`${activeCount} / ${staffLimit}`}
        />
        <SummaryCard
          icon={UserX}
          tone="slate"
          label="Inactive Staff"
          value={inactiveCount}
        />
      </div>

      {/* STAFF TABLE */}

      <section className={panelClass}>

        <TableWrap
          minWidth={900}
          headings={[
            "Staff Member",
            "Contact",
            "Role",
            "Joined Date",
            "Last Active",
            "Status",
            "Actions",
          ]}
        >
          {filteredStaff.length > 0 ? (
            filteredStaff.map((member) => (
              <tr key={member.id} className={rowClass}>
                <td className={tdClass}>
                  <div className="flex items-center gap-3">
                    <div className="flex size-[37px] shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">
                      {member.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="flex flex-col gap-[3px]">
                      <strong className="text-[13px] font-semibold text-slate-800">
                        {member.name}
                      </strong>
                      <small className="text-[11px] text-slate-400">
                        {member.email}
                      </small>
                    </div>
                  </div>
                </td>

                <td className={`${tdClass} text-slate-600`}><span className="inline-flex items-center gap-1.5">{member.phone}<WhatsAppButton phone={member.phone} message={`Hello ${member.name},`} /></span></td>

                <td className={tdClass}>
                  <StatusBadge tone="blue">{member.role}</StatusBadge>
                </td>

                <td className={`${tdClass} text-slate-600`}>{member.joined}</td>

                <td className={`${tdClass} text-slate-600`}>
                  {member.lastActive}
                </td>

                <td className={tdClass}>
                  <StatusBadge tone={statusTone[member.status] || "slate"}>
                    {member.status}
                  </StatusBadge>
                </td>

                <td className={tdClass}>
                  <div className="flex items-center gap-[5px]">
                    <button
                      title="View details"
                      className={iconButtonHover}
                      onClick={() => setShowDetails(member)}
                    >
                      <Eye size={16} />
                    </button>

                    <button
                      title="Edit staff"
                      className={iconButtonHover}
                      onClick={() => openEditModal(member)}
                    >
                      <Edit size={16} />
                    </button>

                    <button
                      title={
                        member.status === "Active"
                          ? "Deactivate account"
                          : "Activate account"
                      }
                      className={iconButtonHover}
                      onClick={() => toggleStatus(member)}
                    >
                      {member.status === "Active" ? (
                        <UserX size={16} />
                      ) : (
                        <UserCheck size={16} />
                      )}
                    </button>

                    <button
                      title="Remove staff"
                      className={iconButtonDanger}
                      onClick={() => deleteStaff(member)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan="7"
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No staff members found.
              </td>
            </tr>
          )}
        </TableWrap>

        <div className={footerClass}>
          Showing {filteredStaff.length} of {staff.length} staff members
        </div>
      </section>

      {/* ADD / EDIT MODAL */}

      {showModal && (
        <Modal
          title={editingStaff ? "Edit Staff Member" : "Add Staff Member"}
          subtitle={
            editingStaff
              ? "Update employee information."
              : "Create a new staff account for your shop."
          }
          closeOnBackdrop={false}
          onClose={closeModal}
        >
          <form className="grid grid-cols-1 gap-4" onSubmit={handleSubmit}>
            <FormGroup label="Full Name *">
              <input
                required
                type="text"
                placeholder="Enter full name"
                value={form.name}
                onChange={setField("name")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Email Address *">
              <input
                required
                type="email"
                placeholder="Enter email address"
                value={form.email}
                onChange={setField("email")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Phone Number *">
              <input
                required
                type="tel"
                maxLength={10}
                placeholder="10-digit phone number"
                value={form.phone}
                onChange={(e) =>
                  setForm({
                    ...form,
                    phone: e.target.value.replace(/\D/g, ""),
                  })
                }
                className={formInput}
              />
            </FormGroup>

            <p className="text-[11px] text-slate-400">Staff sign in at /staff-login with their Gmail address and a one-time code.</p>

            <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-relaxed text-slate-600">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-blue-600" />
              <span>
                Choose what this staff member can do below. Owner-only pages always stay restricted.
              </span>
            </div>

            {server.active && (
              <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                <legend className="mb-2 font-semibold">Branches this person can use</legend>
                {server.branches.map((branch) => {
                  const chosen = form.branchIds ?? [server.currentBranch];
                  return (
                    <label key={branch.id} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={chosen.includes(branch.id)}
                        onChange={(e) =>
                          setForm((current) => ({
                            ...current,
                            branchIds: e.target.checked ? [...chosen, branch.id] : chosen.filter((id) => id !== branch.id),
                          }))
                        }
                      />
                      {branch.name}
                    </label>
                  );
                })}
              </fieldset>
            )}

            <fieldset className="flex flex-col gap-2 text-xs text-slate-700">
              <legend className="mb-2 font-semibold">Permissions</legend>
              {plan === "Basic" && (
                <p className="text-amber-700">
                  Alerts need the Plus or Pro plan. Staff will not see them on Basic.
                </p>
              )}
              {STAFF_SCREENS.map(({ key, label, actions }) => (
                <div key={key} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <strong className="w-20">{label}</strong>
                  {actions.map((action) => (
                    <label key={action} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={!!form.permissions[key]?.[action]}
                        disabled={action !== "view" && !form.permissions[key]?.view}
                        onChange={(e) =>
                          setForm((current) => ({
                            ...current,
                            permissions: {
                              ...current.permissions,
                              [key]: { ...current.permissions[key], [action]: e.target.checked },
                            },
                          }))
                        }
                      />
                      {ACTION_LABELS[action]}
                    </label>
                  ))}
                </div>
              ))}
            </fieldset>

            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end">
              <button
                type="button"
                className={`${btnSecondary} w-full min-[481px]:w-auto`}
                onClick={closeModal}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
              >
                {editingStaff ? "Save Changes" : "Create Staff"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* DETAILS MODAL */}

      {showDetails && (
        <Modal
          title="Staff Details"
          subtitle="Employee account information."
          onClose={() => setShowDetails(null)}
        >
          <div className="mb-4 flex flex-col items-center gap-2 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-600">
              {showDetails.name.charAt(0).toUpperCase()}
            </div>
            <h3 className="text-[17px] font-bold text-slate-800">
              {showDetails.name}
            </h3>
            <StatusBadge tone={statusTone[showDetails.status] || "slate"}>
              {showDetails.status}
            </StatusBadge>
          </div>

          <div className="border-t border-slate-200">
            {[
              [Mail, "Email", showDetails.email],
              [Phone, "Phone", <span className="inline-flex items-center gap-1.5">{showDetails.phone}<WhatsAppButton phone={showDetails.phone} message={`Hello ${showDetails.name},`} /></span>],
              [ShieldCheck, "Role", showDetails.role],
              [CalendarDays, "Joined", showDetails.joined],
              [Clock, "Last Active", showDetails.lastActive],
            ].map(([Icon, label, value]) => (
              <div
                key={label}
                className="flex items-center gap-3 border-b border-slate-200 py-[13px]"
              >
                <Icon size={17} className="shrink-0 text-slate-400" />
                <span className="text-[11px] text-slate-500">{label}</span>
                <strong className="ml-auto text-right text-[13px] font-semibold [overflow-wrap:anywhere] text-slate-800">
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2.5 min-[481px]:flex-row min-[481px]:justify-end">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setShowDetails(null)}
            >
              Close
            </button>

            <button
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={() => {
                setShowDetails(null);
                openEditModal(showDetails);
              }}
            >
              <Edit size={15} />
              Edit Staff
            </button>
          </div>
        </Modal>
      )}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}