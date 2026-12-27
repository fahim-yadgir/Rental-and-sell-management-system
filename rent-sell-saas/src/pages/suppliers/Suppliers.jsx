import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { contactMessage } from "../../data/messages";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import { useMemo, useState } from "react";
import PaySupplier from "./PaySupplier";
import DateFilter, { emptyDateFilter, inDateRange } from "../../components/ui/DateFilter";
import {
  Truck,
  UserPlus,
  Search,
  Download,
  Phone,
  Mail,
  MapPin,
  Eye,
  Pencil,
  Trash2,
  IndianRupee,
  ShoppingCart,
  CalendarDays,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";
import { useStored } from "../../data/store";
import { useSupplierTotals } from "../../data/shop";
import { useServerSuppliers } from "../../data/serverSuppliers";
import { initialSuppliers } from "../../data/sampleData";

const emptyForm = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
};

const filterTabs = [
  { label: "All Suppliers", value: "all" },
  { label: "Outstanding", value: "outstanding" },
  { label: "Clear Balance", value: "clear" },
];

const money = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

/* ---------- Tailwind class constants ---------- */

const summaryTones = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-600",
};

const tableHeadings = [
  "Supplier",
  "Contact Details",
  "Purchases",
  "Total Amount",
  "Paid Amount",
  "Outstanding",
  "Actions",
];

const thClass =
  "border-b border-slate-200 p-3.5 text-[10px] font-semibold tracking-[0.35px] whitespace-nowrap text-slate-500 uppercase";

// No text colour here on purpose: each cell sets its own.
const tdClass =
  "border-b border-slate-100 px-3.5 py-[15px] text-xs whitespace-nowrap";

const iconButton =
  "flex size-[30px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-slate-500 transition duration-200";

/* ---------- Small presentational helper ---------- */

function SummaryCard({ icon: Icon, tone, label, value }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2.5 rounded-[10px] border border-slate-200 bg-white px-3 py-3.5 min-[701px]:flex-row min-[701px]:items-center min-[701px]:gap-[15px] min-[701px]:p-5">
      <div
        className={`flex size-[43px] shrink-0 items-center justify-center rounded-[9px] ${summaryTones[tone]}`}
      >
        <Icon size={21} />
      </div>

      <div>
        <p className="mb-[5px] text-[10px] font-medium text-slate-500 min-[701px]:text-xs">
          {label}
        </p>
        <h3 className="text-base font-bold text-slate-800 min-[701px]:text-[21px]">
          {value}
        </h3>
      </div>
    </div>
  );
}

export default function Suppliers() {
  const [savedSuppliers, setSuppliers] = useStored("suppliers", initialSuppliers);
  const localSuppliers = useSupplierTotals(savedSuppliers);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [toast, setToast] = useState("");
  const [share, setShare] = useState(null);
  const [payingSupplier, setPayingSupplier] = useState(null);
  // Signed-in owners keep suppliers on the backend
  const server = useServerSuppliers(setToast);
  const suppliers = server.active ? server.suppliers : localSuppliers;
  // Suppliers saved in this browser that the server does not have yet
  const notCopied = server.active && server.loaded ? savedSuppliers.filter((s) => !server.has(s)) : [];

  const copyOld = async () => {
    if (!(await askConfirm(`Copy ${notCopied.length} suppliers saved in this browser? Contact details only; old balances are not copied.`))) return;
    const { added, failed } = await server.copy(notCopied);
    setToast(`Copied ${added}. Failed: ${failed.length}${failed.length ? ` (${failed[0]})` : ""}.`);
  };

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const [dateFilter, setDateFilter] = useState(emptyDateFilter);
  const datedSuppliers = suppliers.filter((supplier) => inDateRange(supplier.joined, dateFilter));

  const filteredSuppliers = useMemo(() => {
    return datedSuppliers.filter((supplier) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        supplier.name.toLowerCase().includes(searchText) ||
        supplier.contactPerson.toLowerCase().includes(searchText) ||
        supplier.phone.includes(searchText) ||
        supplier.email.toLowerCase().includes(searchText) ||
        supplier.id.toLowerCase().includes(searchText);

      const matchesFilter =
        filter === "all" ||
        (filter === "outstanding" && supplier.outstanding > 0) ||
        (filter === "clear" && supplier.outstanding === 0);

      return matchesSearch && matchesFilter;
    });
  }, [suppliers, search, filter, dateFilter]);

  const totalPurchases = datedSuppliers.reduce(
    (sum, supplier) => sum + supplier.totalPurchases,
    0
  );

  const totalAmount = datedSuppliers.reduce(
    (sum, supplier) => sum + supplier.totalAmount,
    0
  );

  const totalOutstanding = datedSuppliers.reduce(
    (sum, supplier) => sum + supplier.outstanding,
    0
  );

  const openAddForm = () => {
    setEditingSupplier(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (supplier) => {
    setEditingSupplier(supplier);

    setForm({
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
    });

    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingSupplier(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.phone.trim()) {
      showToast("Supplier name and phone are required.");
      return;
    }

    if (!/^[0-9+\-\s()]{7,18}$/.test(form.phone.trim())) {
      showToast("Enter a valid phone number.");
      return;
    }

    if (!(await askConfirm(editingSupplier ? "Save changes to this supplier?" : "Add this supplier?"))) return;

    if (server.active) {
      try {
        await server.save(form, editingSupplier);
      } catch (error) {
        showToast(error.message);
        return;
      }
      setShare(contactMessage(form, "supplier"));
      showToast("Supplier saved.");
    } else if (editingSupplier) {
      setSuppliers((previous) =>
        previous.map((supplier) =>
          supplier.id === editingSupplier.id
            ? { ...supplier, ...form }
            : supplier
        )
      );

      setShare(contactMessage(form, "supplier"));
      showToast("Supplier updated successfully.");
    } else {
      const newSupplier = {
        id: `SUP-${Date.now()}`,
        ...form,
        totalPurchases: 0,
        totalAmount: 0,
        paidAmount: 0,
        outstanding: 0,
        joined: new Date().toLocaleDateString("en-CA"),
      };

      setSuppliers((previous) => [newSupplier, ...previous]);

      setShare(contactMessage(form, "supplier"));
      showToast("Supplier added successfully.");
    }

    closeForm();
  };

  const deleteSupplier = async (supplier) => {
    const confirmed = await askConfirm(`Delete supplier ${supplier.name}?`);

    if (!confirmed) return;

    if (server.active) {
      try {
        await server.remove(supplier);
      } catch (error) {
        showToast(error.message);
        return;
      }
    } else setSuppliers((previous) =>
      previous.filter((item) => item.id !== supplier.id)
    );

    if (selectedSupplier?.id === supplier.id) {
      setSelectedSupplier(null);
    }

    showToast("Supplier deleted successfully.");
  };

  const exportCSV = () => {
    const headers = [
      "Supplier ID",
      "Supplier Name",
      "Contact Person",
      "Phone",
      "Email",
      "Address",
      "Total Purchases",
      "Total Amount",
      "Paid Amount",
      "Outstanding",
      "Joined Date",
    ];

    const rows = filteredSuppliers.map((supplier) => [
      supplier.id,
      supplier.name,
      supplier.contactPerson,
      supplier.phone,
      supplier.email,
      supplier.address,
      supplier.totalPurchases,
      supplier.totalAmount,
      supplier.paidAmount,
      supplier.outstanding,
      supplier.joined,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "suppliers.csv";
    link.click();

    URL.revokeObjectURL(url);
    showToast("Supplier CSV exported.");
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 text-slate-800 min-[701px]:gap-[22px]">
      {/* TOAST */}

      {toast && (
        <div className="fixed top-[75px] right-3 z-[2000] max-w-[calc(100vw-24px)] rounded-[7px] border-l-4 border-blue-600 bg-slate-800 px-5 py-[13px] text-[13px] text-white shadow-[0_5px_20px_rgba(15,23,42,0.15)] min-[701px]:top-[85px] min-[701px]:right-[25px]">
          {toast}
        </div>
      )}

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-bold text-slate-800 min-[701px]:text-[25px]">
            Suppliers
          </h1>
          <p className="mt-1.5 text-[13px] text-slate-500">
            Manage supplier details and purchase accounts.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 min-[701px]:w-auto min-[701px]:flex-row">
          <button className={btnSecondary} onClick={exportCSV}>
            <Download size={16} />
            Export CSV
          </button>

          {notCopied.length > 0 && (
            <button className={btnSecondary} onClick={copyOld}>
              Copy {notCopied.length} from this browser
            </button>
          )}

          <button className={btnPrimary} onClick={openAddForm}>
            <UserPlus size={16} />
            Add Supplier
          </button>
        </div>
      </div>

      <DateFilter value={dateFilter} onChange={setDateFilter} />

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-2 gap-2.5 min-[701px]:gap-4 min-[1101px]:grid-cols-4">
        <SummaryCard
          icon={Truck}
          tone="blue"
          label="Total Suppliers"
          value={datedSuppliers.length}
        />
        <SummaryCard
          icon={ShoppingCart}
          tone="blue"
          label="Total Purchases"
          value={totalPurchases}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="green"
          label="Purchase Value"
          value={money(totalAmount)}
        />
        <SummaryCard
          icon={IndianRupee}
          tone="red"
          label="Outstanding Payments"
          value={money(totalOutstanding)}
        />
      </div>

      {/* SUPPLIER DIRECTORY */}

      <section className="overflow-hidden rounded-[10px] border border-slate-200 bg-white">
        <div className="p-[17px] min-[701px]:p-5">
          <h2 className="text-base font-semibold text-slate-800">
            Supplier Directory
          </h2>
          <p className="mt-[5px] text-xs text-slate-500">
            View and manage your business suppliers.
          </p>
        </div>

        {/* FILTERS */}

        <div className="flex flex-col items-stretch justify-between gap-[15px] border-y border-slate-200 bg-slate-50 p-[13px] min-[701px]:flex-row min-[701px]:flex-wrap min-[701px]:items-center min-[701px]:px-5 min-[701px]:py-3.5">
          <div className="flex h-10 w-full max-w-full items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[11px] text-slate-400 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.08)] min-[701px]:w-[320px]">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search supplier, contact, phone or ID..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full min-w-0 border-0 bg-transparent p-0 text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-[5px] overflow-x-auto pb-[3px] min-[701px]:flex-wrap min-[701px]:overflow-visible min-[701px]:pb-0">
            {filterTabs.map((item) => (
              <button
                key={item.value}
                className={`shrink-0 cursor-pointer rounded-md border px-3 py-2 text-[11px] font-semibold transition duration-200 ${
                  filter === item.value
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                }`}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* TABLE */}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[950px] border-collapse text-left">
            <thead className="bg-slate-50">
              <tr>
                {tableHeadings.map((heading) => (
                  <th key={heading} className={thClass}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredSuppliers.map((supplier) => (
                <tr
                  key={supplier.id}
                  className="hover:bg-slate-50 [&:last-child>td]:border-b-0"
                >
                  <td className={tdClass}>
                    <div className="flex items-center gap-3">
                      <div className="flex size-[37px] shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">
                        {supplier.name.charAt(0).toUpperCase()}
                      </div>

                      <div className="flex flex-col gap-[3px]">
                        <strong className="text-[13px] font-semibold text-slate-800">
                          {supplier.name}
                        </strong>
                        <span className="text-[11px] text-slate-400">
                          {supplier.id}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className={tdClass}>
                    <div className="flex flex-col gap-1.5 text-slate-600">
                      <strong className="text-xs font-semibold text-slate-800">
                        {supplier.contactPerson || "Not provided"}
                      </strong>
                      <span className="flex items-center gap-1.5">
                        <Phone size={13} className="text-slate-400" />
                        <span className="inline-flex items-center gap-1.5">{supplier.phone}<WhatsAppButton phone={supplier.phone} message={`Hello ${supplier.name},`} /></span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Mail size={13} className="text-slate-400" />
                        {supplier.email || "No email"}
                      </span>
                    </div>
                  </td>

                  <td className={`${tdClass} text-slate-600`}>
                    {supplier.totalPurchases}
                  </td>

                  <td className={`${tdClass} font-bold text-slate-800`}>
                    {money(supplier.totalAmount)}
                  </td>

                  <td className={`${tdClass} font-semibold text-green-600`}>
                    {money(supplier.paidAmount)}
                  </td>

                  <td className={tdClass}>
                    <span
                      className={`inline-flex items-center rounded-[5px] px-[9px] py-[5px] text-[11px] font-semibold ${
                        supplier.outstanding > 0
                          ? "bg-red-50 text-red-600"
                          : "bg-green-50 text-green-600"
                      }`}
                    >
                      {money(supplier.outstanding)}
                    </span>
                  </td>

                  <td className={tdClass}>
                    <div className="flex items-center gap-[5px]">
                      {supplier.outstanding > 0 && (
                        <button
                          className="cursor-pointer rounded-md bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                          onClick={() => setPayingSupplier(supplier)}
                        >
                          Pay
                        </button>
                      )}

                      <button
                        title="View supplier"
                        className={`${iconButton} hover:bg-blue-50 hover:text-blue-600`}
                        onClick={() => setSelectedSupplier(supplier)}
                      >
                        <Eye size={16} />
                      </button>

                      <button
                        title="Edit supplier"
                        className={`${iconButton} hover:bg-blue-50 hover:text-blue-600`}
                        onClick={() => openEditForm(supplier)}
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        title="Delete supplier"
                        className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                        onClick={() => deleteSupplier(supplier)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredSuppliers.length === 0 && (
            <div className="flex flex-col items-center px-5 py-[45px] text-center text-slate-400">
              <Truck size={35} />
              <h3 className="mt-3 mb-[5px] text-sm font-semibold text-slate-700">
                No suppliers found
              </h3>
              <p className="text-xs">
                Try another search or add a new supplier.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-[13px] text-[11px] text-slate-500 min-[701px]:px-5 min-[701px]:py-3.5">
          Showing {filteredSuppliers.length} of {suppliers.length} suppliers
        </div>
      </section>

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <Modal
          title={editingSupplier ? "Edit Supplier" : "Add New Supplier"}
          subtitle="Enter supplier contact information."
          onClose={closeForm}
        >
          <form className="grid grid-cols-1 gap-4" onSubmit={handleSubmit}>
            <FormGroup label="Supplier / Company Name *">
              <input
                required
                type="text"
                placeholder="Enter company name"
                value={form.name}
                onChange={setField("name")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Contact Person">
              <input
                type="text"
                placeholder="Enter contact person's name"
                value={form.contactPerson}
                onChange={setField("contactPerson")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Phone Number *">
              <input
                required
                type="tel"
                placeholder="Enter phone number"
                value={form.phone}
                onChange={setField("phone")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Email Address">
              <input
                type="email"
                placeholder="Enter email address"
                value={form.email}
                onChange={setField("email")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Business Address">
              <textarea
                rows="3"
                placeholder="Enter supplier address"
                value={form.address}
                onChange={setField("address")}
                className={`${formInput} h-auto resize-y py-2.5`}
              />
            </FormGroup>

            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end">
              <button
                type="button"
                className={`${btnSecondary} w-full min-[481px]:w-auto`}
                onClick={closeForm}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
              >
                {editingSupplier ? "Update Supplier" : "Save Supplier"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {payingSupplier && (
        <PaySupplier
          supplier={payingSupplier}
          onPay={server.active ? server.pay : undefined}
          setSuppliers={setSuppliers}
          onClose={() => setPayingSupplier(null)}
          onPaid={(text, details) => {
            showToast(text);
            setShare(details);
          }}
        />
      )}

      {/* DETAILS MODAL */}

      {selectedSupplier && (
        <Modal
          title="Supplier Details"
          subtitle="Supplier profile and account overview."
          onClose={() => setSelectedSupplier(null)}
        >
          <div className="mb-4 flex flex-col items-center gap-1.5 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-600">
              {selectedSupplier.name.charAt(0).toUpperCase()}
            </div>
            <h3 className="mt-1.5 text-[17px] font-bold text-slate-800">
              {selectedSupplier.name}
            </h3>
            <span className="text-xs text-slate-400">
              {selectedSupplier.id}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {[
              [
                null,
                "Contact Person",
                selectedSupplier.contactPerson || "Not provided",
              ],
              [Phone, "Phone", <span className="inline-flex items-center gap-1.5">{selectedSupplier.phone}<WhatsAppButton phone={selectedSupplier.phone} message={`Hello ${selectedSupplier.name},`} /></span>],
              [Mail, "Email", selectedSupplier.email || "Not provided"],
              [MapPin, "Address", selectedSupplier.address || "Not provided"],
              [CalendarDays, "Joined", selectedSupplier.joined],
              [null, "Total Purchases", selectedSupplier.totalPurchases],
              [null, "Total Amount", money(selectedSupplier.totalAmount)],
              [null, "Paid Amount", money(selectedSupplier.paidAmount)],
              [
                null,
                "Outstanding",
                money(selectedSupplier.outstanding),
                "text-red-600",
              ],
            ].map(([Icon, label, value, valueClass]) => (
              <div
                key={label}
                className="flex flex-col gap-1.5 border-b border-slate-200 py-[13px]"
              >
                <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  {Icon && <Icon size={14} />}
                  {label}
                </span>
                <strong
                  className={`text-[13px] font-semibold [overflow-wrap:anywhere] ${
                    valueClass || "text-slate-800"
                  }`}
                >
                  {value}
                </strong>
              </div>
            ))}
          </div>

          <button
            className={`${btnPrimary} mt-5 w-full`}
            onClick={() => setSelectedSupplier(null)}
          >
            Close
          </button>
        </Modal>
      )}
      <SharePrompt data={share} onClose={() => setShare(null)} />
    </div>
  );
}