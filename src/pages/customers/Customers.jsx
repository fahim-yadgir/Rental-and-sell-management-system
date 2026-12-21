
import { askConfirm } from "../../components/ui/Confirm";
import SharePrompt from "../../components/ui/SharePrompt";
import { contactMessage } from "../../data/messages";
import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import DateFilter, {
  emptyDateFilter,
  inDateRange,
} from "../../components/ui/DateFilter";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import {
  Users,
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
  ShoppingBag,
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
import { useCustomerTotals } from "../../data/shop";
import { initialCustomers } from "../../data/sampleData";

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
};

const filterTabs = [
  { label: "All Customers", value: "all" },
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
  "Customer",
  "Contact Details",
  "Total Orders",
  "Total Spent",
  "Outstanding",
  "Joined Date",
  "Actions",
];

const thClass =
  "border-b border-slate-200 p-3.5 text-[10px] font-semibold tracking-[0.35px] whitespace-nowrap text-slate-500 uppercase";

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

export default function Customers() {
  const { isStaff } = useAuth();

  const [savedCustomers, setCustomers] = useStored(
    "customers",
    initialCustomers
  );

  // Staff-only hidden customer list.
  // Original customer records remain available to Owner.
  const [staffHiddenCustomerIds, setStaffHiddenCustomerIds] =
    useStored("staffHiddenCustomerIds", []);

  const customers = useCustomerTotals(savedCustomers);

  // Date filter applies only to Owner.
  const [dateFilter, setDateFilter] = useState(emptyDateFilter);

  const ownerDatedCustomers = useMemo(() => {
    return customers.filter((customer) =>
      inDateRange(customer.joined, dateFilter)
    );
  }, [customers, dateFilter]);

  const visibleCustomers = isStaff
    ? customers.filter(
        (customer) => !staffHiddenCustomerIds.includes(customer.id)
      )
    : ownerDatedCustomers;

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [toast, setToast] = useState("");
  const [share, setShare] = useState(null);

  const setField = (field) => (event) =>
    setForm((current) => ({
      ...current,
      [field]: event.target.value,
    }));

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 2500);
  };

  const filteredCustomers = useMemo(() => {
    return visibleCustomers.filter((customer) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        customer.name.toLowerCase().includes(searchText) ||
        customer.phone.includes(searchText) ||
        customer.email.toLowerCase().includes(searchText) ||
        customer.id.toLowerCase().includes(searchText);

      const matchesFilter =
        filter === "all" ||
        (filter === "outstanding" && customer.outstanding > 0) ||
        (filter === "clear" && customer.outstanding === 0);

      return matchesSearch && matchesFilter;
    });
  }, [visibleCustomers, search, filter]);

  // Owner summary cards use date-filtered customer data.
  const summaryCustomers = isStaff ? [] : ownerDatedCustomers;

  const totalOutstanding = summaryCustomers.reduce(
    (sum, customer) => sum + Number(customer.outstanding || 0),
    0
  );

  const totalSpent = summaryCustomers.reduce(
    (sum, customer) => sum + Number(customer.totalSpent || 0),
    0
  );

  const totalOrders = summaryCustomers.reduce(
    (sum, customer) => sum + customer.totalOrders,
    0
  );

  const openAddForm = () => {
    setEditingCustomer(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (customer) => {
    if (isStaff) return;

    setEditingCustomer(customer);

    setForm({
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
    });

    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingCustomer(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isStaff && editingCustomer) return;

    if (!form.name.trim() || !form.phone.trim()) {
      showToast("Customer name and phone are required.");
      return;
    }

    if (!/^[0-9+\-\s()]{7,18}$/.test(form.phone.trim())) {
      showToast("Enter a valid phone number.");
      return;
    }

    const confirmed = await askConfirm(
      editingCustomer
        ? "Save changes to this customer?"
        : "Add this customer?"
    );

    if (!confirmed) return;

    if (editingCustomer) {
      setCustomers((previous) =>
        previous.map((customer) =>
          customer.id === editingCustomer.id
            ? { ...customer, ...form }
            : customer
        )
      );

      setShare(contactMessage(form, "customer"));
      showToast("Customer updated successfully.");
    } else {
      const newCustomer = {
        id: `CUS-${Date.now()}`,
        ...form,
        totalOrders: 0,
        totalSpent: 0,
        outstanding: 0,
        joined: new Date().toLocaleDateString("en-CA"),
      };

      setCustomers((previous) => [newCustomer, ...previous]);

      setShare(contactMessage(form, "customer"));
      showToast("Customer added successfully.");
    }

    closeForm();
  };

  const deleteCustomer = async (customer) => {
    if (isStaff) {
      const confirmed = await askConfirm(
        `Remove ${customer.name} from your customer list?`
      );

      if (!confirmed) return;

      // Hide customer only from Staff view.
      setStaffHiddenCustomerIds((previous) =>
        previous.includes(customer.id)
          ? previous
          : [...previous, customer.id]
      );

      if (selectedCustomer?.id === customer.id) {
        setSelectedCustomer(null);
      }

      showToast("Customer removed from your view.");
      return;
    }

    // Owner permanently deletes the customer.
    const confirmed = await askConfirm(
      `Delete customer ${customer.name}?`
    );

    if (!confirmed) return;

    setCustomers((previous) =>
      previous.filter((item) => item.id !== customer.id)
    );

    if (selectedCustomer?.id === customer.id) {
      setSelectedCustomer(null);
    }

    showToast("Customer deleted successfully.");
  };

  const exportCSV = () => {
    if (isStaff) return;

    const headers = [
      "Customer ID",
      "Name",
      "Phone",
      "Email",
      "Address",
      "Total Orders",
      "Total Spent",
      "Outstanding",
      "Joined Date",
    ];

    const rows = filteredCustomers.map((customer) => [
      customer.id,
      customer.name,
      customer.phone,
      customer.email,
      customer.address,
      customer.totalOrders,
      customer.totalSpent,
      customer.outstanding,
      customer.joined,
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
    link.download = "customers.csv";
    link.click();

    URL.revokeObjectURL(url);

    showToast("Customer CSV exported.");
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 text-slate-800 min-[701px]:gap-[22px]">
      {/* TOAST */}

      {toast && (
        <div className="fixed top-[75px] right-3 z-[1200] max-w-[calc(100vw-24px)] rounded-[7px] border-l-4 border-blue-600 bg-slate-800 px-[18px] py-[13px] text-xs text-white shadow-[0_5px_20px_rgba(15,23,42,0.15)] min-[701px]:top-[85px] min-[701px]:right-[25px]">
          {toast}
        </div>
      )}

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[21px] font-bold text-slate-800 min-[701px]:text-[25px]">
            Customers
          </h1>

          <p className="mt-1.5 text-[13px] text-slate-500">
            Manage customer profiles and transaction records.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 min-[701px]:w-auto min-[701px]:flex-row">
          {!isStaff && (
            <button
              className={btnSecondary}
              onClick={exportCSV}
            >
              <Download size={16} />
              Export CSV
            </button>
          )}

          <button
            className={btnPrimary}
            onClick={openAddForm}
          >
            <UserPlus size={16} />
            Add Customer
          </button>
        </div>
      </div>

      {/* OWNER-ONLY DATE FILTER */}

      {!isStaff && (
        <DateFilter
          value={dateFilter}
          onChange={setDateFilter}
        />
      )}

      {/* SUMMARY CARDS - OWNER ONLY */}

      {!isStaff && (
        <div className="grid grid-cols-2 gap-2.5 min-[701px]:gap-4 min-[1101px]:grid-cols-4">
          <SummaryCard
            icon={Users}
            tone="blue"
            label="Total Customers"
            value={ownerDatedCustomers.length}
          />

          <SummaryCard
            icon={ShoppingBag}
            tone="green"
            label="Total Orders"
            value={totalOrders}
          />

          <SummaryCard
            icon={IndianRupee}
            tone="blue"
            label="Total Customer Spending"
            value={money(totalSpent)}
          />

          <SummaryCard
            icon={IndianRupee}
            tone="red"
            label="Outstanding Payments"
            value={money(totalOutstanding)}
          />
        </div>
      )}

      {/* CUSTOMER DIRECTORY */}

      <section className="overflow-hidden rounded-[10px] border border-slate-200 bg-white">
        <div className="p-[17px] min-[701px]:p-5">
          <h2 className="text-base font-semibold text-slate-800">
            Customer Directory
          </h2>

          <p className="mt-[5px] text-xs text-slate-500">
            View and manage all registered customers.
          </p>
        </div>

        {/* FILTERS */}

        <div className="flex flex-col items-stretch justify-between gap-[15px] border-y border-slate-200 bg-slate-50 p-[13px] min-[701px]:flex-row min-[701px]:flex-wrap min-[701px]:items-center min-[701px]:px-5 min-[701px]:py-3.5">
          <div className="flex h-10 w-full max-w-full items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[11px] text-slate-400 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.08)] min-[701px]:w-[300px]">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search name, phone, email or ID..."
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
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead className="bg-slate-50">
              <tr>
                {tableHeadings.map((heading) => (
                  <th
                    key={heading}
                    className={thClass}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredCustomers.map((customer) => (
                <tr
                  key={customer.id}
                  className="hover:bg-slate-50 [&:last-child>td]:border-b-0"
                >
                  <td className={tdClass}>
                    <div className="flex items-center gap-3">
                      <div className="flex size-[37px] shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-600">
                        {customer.name.charAt(0).toUpperCase()}
                      </div>

                      <div className="flex flex-col gap-[3px]">
                        <strong className="text-[13px] font-semibold text-slate-800">
                          {customer.name}
                        </strong>

                        <span className="text-[11px] text-slate-400">
                          {customer.id}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className={tdClass}>
                    <div className="flex flex-col gap-1.5 text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <Phone
                          size={13}
                          className="text-slate-400"
                        />

                        <span className="inline-flex items-center gap-1.5">
                          {customer.phone}

                          <WhatsAppButton
                            phone={customer.phone}
                            message={
                              customer.outstanding > 0
                                ? `Hello ${customer.name},\nThis is a reminder that ₹${customer.outstanding} is pending on your account.`
                                : `Hello ${customer.name},`
                            }
                          />
                        </span>
                      </span>

                      <span className="flex items-center gap-1.5">
                        <Mail
                          size={13}
                          className="text-slate-400"
                        />

                        {customer.email || "No email"}
                      </span>
                    </div>
                  </td>

                  <td className={`${tdClass} text-slate-600`}>
                    {customer.totalOrders}
                  </td>

                  <td className={`${tdClass} font-bold text-slate-800`}>
                    {money(customer.totalSpent)}
                  </td>

                  <td className={tdClass}>
                    <span
                      className={`inline-flex items-center rounded-[5px] px-[9px] py-[5px] text-[11px] font-semibold ${
                        customer.outstanding > 0
                          ? "bg-red-50 text-red-600"
                          : "bg-green-50 text-green-600"
                      }`}
                    >
                      {money(customer.outstanding)}
                    </span>
                  </td>

                  <td className={`${tdClass} text-slate-600`}>
                    {customer.joined}
                  </td>

                  <td className={tdClass}>
                    <div className="flex items-center gap-[5px]">
                      <button
                        title="View customer"
                        className={`${iconButton} hover:bg-blue-50 hover:text-blue-600`}
                        onClick={() => setSelectedCustomer(customer)}
                      >
                        <Eye size={16} />
                      </button>

                      {!isStaff && (
                        <button
                          title="Edit customer"
                          className={`${iconButton} hover:bg-blue-50 hover:text-blue-600`}
                          onClick={() => openEditForm(customer)}
                        >
                          <Pencil size={15} />
                        </button>
                      )}

                      <button
                        title={
                          isStaff
                            ? "Remove from your view"
                            : "Delete customer"
                        }
                        className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                        onClick={() => deleteCustomer(customer)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredCustomers.length === 0 && (
            <div className="flex flex-col items-center px-5 py-[45px] text-center text-slate-400">
              <Users size={35} />

              <h3 className="mt-3 mb-[5px] text-sm font-semibold text-slate-700">
                No customers found
              </h3>

              <p className="text-xs">
                Try another search or add a new customer.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-[13px] text-[11px] text-slate-500 min-[701px]:px-5 min-[701px]:py-3.5">
          Showing {filteredCustomers.length} of {visibleCustomers.length} customers
        </div>
      </section>

      {/* ADD / EDIT MODAL */}

      {showForm && (
        <Modal
          title={editingCustomer ? "Edit Customer" : "Add New Customer"}
          subtitle="Enter the customer's contact information."
          onClose={closeForm}
        >
          <form
            className="grid grid-cols-1 gap-4"
            onSubmit={handleSubmit}
          >
            <FormGroup label="Customer Name *">
              <input
                required
                type="text"
                placeholder="Enter customer name"
                value={form.name}
                onChange={setField("name")}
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

            <FormGroup label="Address">
              <textarea
                rows="3"
                placeholder="Enter customer address"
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
                {editingCustomer ? "Update Customer" : "Save Customer"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* DETAILS MODAL */}

      {selectedCustomer && (
        <Modal
          title="Customer Details"
          subtitle="Customer profile and account overview."
          onClose={() => setSelectedCustomer(null)}
        >
          <div className="mb-4 flex flex-col items-center gap-1.5 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-blue-600">
              {selectedCustomer.name.charAt(0).toUpperCase()}
            </div>

            <h3 className="mt-1.5 text-[17px] font-bold text-slate-800">
              {selectedCustomer.name}
            </h3>

            <span className="text-xs text-slate-400">
              {selectedCustomer.id}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {[
              [
                Phone,
                "Phone",
                <span className="inline-flex items-center gap-1.5">
                  {selectedCustomer.phone}

                  <WhatsAppButton
                    phone={selectedCustomer.phone}
                    message={
                      selectedCustomer.outstanding > 0
                        ? `Hello ${selectedCustomer.name},\nThis is a reminder that ₹${selectedCustomer.outstanding} is pending on your account.`
                        : `Hello ${selectedCustomer.name},`
                    }
                  />
                </span>,
              ],
              [
                Mail,
                "Email",
                selectedCustomer.email || "Not provided",
              ],
              [
                MapPin,
                "Address",
                selectedCustomer.address || "Not provided",
              ],
              [
                CalendarDays,
                "Joined",
                selectedCustomer.joined,
              ],
              [
                null,
                "Total Orders",
                selectedCustomer.totalOrders,
              ],
              [
                null,
                "Total Spent",
                money(selectedCustomer.totalSpent),
              ],
              [
                null,
                "Outstanding",
                money(selectedCustomer.outstanding),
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
            onClick={() => setSelectedCustomer(null)}
          >
            Close
          </button>
        </Modal>
      )}

      <SharePrompt
        data={share}
        onClose={() => setShare(null)}
      />
    </div>
  );
}
