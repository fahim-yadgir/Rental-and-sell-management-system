import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Download,
  Eye,
  CalendarDays,
  Clock,
  Package,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";

import {
  btnPrimary,
  btnSecondary,
  formInput,
} from "../../components/ui/classes";
import Modal from "../../components/ui/Modal";
import FormGroup from "../../components/ui/FormGroup";

const initialRentals = [
  {
    id: "RNT-2026-001",
    customer: "Rahul Sharma",
    phone: "9876543210",
    product: "DSLR Camera",
    quantity: 1,
    startDate: "2026-12-19",
    returnDate: "2026-12-23",
    duration: 4,
    rate: 800,
    deposit: 3000,
    advance: 1600,
    status: "Active",
  },
  {
    id: "RNT-2026-002",
    customer: "Priya Deshmukh",
    phone: "9876543211",
    product: "LED Projector",
    quantity: 2,
    startDate: "2026-12-20",
    returnDate: "2026-12-21",
    duration: 1,
    rate: 1200,
    deposit: 2000,
    advance: 2400,
    status: "Upcoming",
  },
  {
    id: "RNT-2026-003",
    customer: "Amit Enterprises",
    phone: "9876543212",
    product: "Cordless Drill",
    quantity: 1,
    startDate: "2026-12-15",
    returnDate: "2026-12-18",
    duration: 3,
    rate: 500,
    deposit: 1500,
    advance: 1500,
    status: "Overdue",
  },
  {
    id: "RNT-2026-004",
    customer: "Creative Events",
    phone: "9876543213",
    product: "Wireless Microphone",
    quantity: 2,
    startDate: "2026-12-10",
    returnDate: "2026-12-12",
    duration: 2,
    rate: 600,
    deposit: 2000,
    advance: 2400,
    status: "Returned",
  },
];

const filters = [
  "All",
  "Active",
  "Upcoming",
  "Overdue",
  "Returned",
];

const money = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN")}`;

const emptyRental = () => ({
  customer: "",
  phone: "",
  product: "",
  quantity: 1,
  startDate: new Date().toISOString().slice(0, 10),
  returnDate: "",
  duration: 1,
  rate: "",
  deposit: "",
  advance: "",
  period: "Daily",
});

/* ---------- Tailwind class constants ---------- */

const summaryTones = {
  blue: "bg-blue-50 text-blue-600",
  green: "bg-green-50 text-green-600",
  red: "bg-red-50 text-red-600",
};

const statusStyles = {
  active: "bg-green-100 text-green-700",
  upcoming: "bg-blue-100 text-blue-700",
  overdue: "bg-red-100 text-red-600",
  returned: "bg-slate-100 text-slate-500",
};

const tableHeadings = [
  "Rental ID",
  "Customer",
  "Product",
  "Quantity",
  "Start Date",
  "Return Date",
  "Rental Amount",
  "Status",
  "Action",
];

const thClass =
  "border-b border-slate-200 px-3.5 py-[13px] text-[10px] font-bold tracking-[0.35px] whitespace-nowrap text-slate-500 uppercase";

// No text colour here on purpose: each cell sets its own.
const tdClass =
  "border-b border-slate-100 px-3.5 py-[15px] text-xs whitespace-nowrap";

function SummaryCard({ icon: Icon, tone, label, value, hint }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-2.5 rounded-[10px] border border-slate-200 bg-white px-3 py-[15px] shadow-[0_2px_5px_rgba(15,23,42,0.025)] max-[480px]:px-[9px] max-[480px]:py-3 min-[701px]:flex-row min-[701px]:items-center min-[701px]:gap-[15px] min-[701px]:px-[18px] min-[701px]:py-[21px]">
      <div
        className={`flex size-[43px] shrink-0 items-center justify-center rounded-[9px] ${summaryTones[tone]}`}
      >
        <Icon size={20} />
      </div>

      <div>
        <span className="mb-[5px] block text-[10px] font-medium text-slate-500 min-[701px]:text-xs">
          {label}
        </span>
        <h3 className="text-[17px] font-bold tracking-[-0.5px] text-slate-800 max-[480px]:text-[15px] min-[701px]:text-[21px]">
          {value}
        </h3>
        <small className="mt-[5px] block text-[9px] text-slate-400 min-[701px]:text-[11px]">
          {hint}
        </small>
      </div>
    </div>
  );
}

export default function Rentals() {
  const [rentals, setRentals] = useState(initialRentals);
  const [activeFilter, setActiveFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selectedRental, setSelectedRental] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [returnRental, setReturnRental] = useState(null);

  const [newRental, setNewRental] = useState(emptyRental);

  const setField = (field) => (event) =>
    setNewRental((current) => ({ ...current, [field]: event.target.value }));

  const filteredRentals = useMemo(() => {
    return rentals.filter((rental) => {
      const matchesFilter =
        activeFilter === "All" ||
        rental.status === activeFilter;

      const query = search.toLowerCase();

      const matchesSearch =
        rental.id.toLowerCase().includes(query) ||
        rental.customer.toLowerCase().includes(query) ||
        rental.product.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [rentals, activeFilter, search]);

  const activeCount = rentals.filter(
    (r) => r.status === "Active"
  ).length;

  const upcomingCount = rentals.filter(
    (r) => r.status === "Upcoming"
  ).length;

  const overdueCount = rentals.filter(
    (r) => r.status === "Overdue"
  ).length;

  const rentalRevenue = rentals
    .filter((r) => r.status !== "Upcoming")
    .reduce(
      (sum, rental) =>
        sum + rental.rate * rental.duration * rental.quantity,
      0
    );

  const handleCreateRental = (event) => {
    event.preventDefault();

    const rate = Number(newRental.rate);
    const quantity = Number(newRental.quantity);
    const duration = Number(newRental.duration);
    const deposit = Number(newRental.deposit || 0);
    const advance = Number(newRental.advance || 0);

    if (
      !newRental.customer.trim() ||
      !newRental.product.trim() ||
      !newRental.returnDate ||
      !Number.isFinite(rate) ||
      rate <= 0 ||
      !Number.isFinite(quantity) ||
      quantity < 1 ||
      !Number.isFinite(duration) ||
      duration < 1 ||
      !Number.isFinite(deposit) ||
      deposit < 0 ||
      !Number.isFinite(advance) ||
      advance < 0
    ) {
      return;
    }

    if (newRental.returnDate < newRental.startDate) {
      return;
    }

    const rental = {
      id: `RNT-${Date.now()}`,
      customer: newRental.customer.trim(),
      phone: newRental.phone.trim(),
      product: newRental.product.trim(),
      quantity,
      startDate: newRental.startDate,
      returnDate: newRental.returnDate,
      duration,
      rate,
      deposit,
      advance,
      period: newRental.period,
      status:
        newRental.startDate > new Date().toISOString().slice(0, 10)
          ? "Upcoming"
          : "Active",
    };

    setRentals((previous) => [rental, ...previous]);
    setShowCreateModal(false);
    setNewRental(emptyRental());
  };

  const completeReturn = () => {
    if (!returnRental) return;

    setRentals((previous) =>
      previous.map((rental) =>
        rental.id === returnRental.id
          ? { ...rental, status: "Returned" }
          : rental
      )
    );

    setReturnRental(null);
    setSelectedRental(null);
  };

  const exportCSV = () => {
    const headers = [
      "Rental ID",
      "Customer",
      "Phone",
      "Product",
      "Quantity",
      "Start Date",
      "Return Date",
      "Duration",
      "Rate",
      "Deposit",
      "Advance",
      "Status",
    ];

    const rows = filteredRentals.map((rental) => [
      rental.id,
      rental.customer,
      rental.phone,
      rental.product,
      rental.quantity,
      rental.startDate,
      rental.returnDate,
      rental.duration,
      rental.rate,
      rental.deposit,
      rental.advance,
      rental.status,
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
    link.download = "rental-report.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  const rentalTotal = (rental) =>
    rental.rate * rental.duration * rental.quantity;

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 text-slate-800 min-[701px]:gap-[22px]">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[21px] font-bold text-slate-800 min-[701px]:text-[25px]">
            Rental Management
          </h2>
          <p className="mt-1.5 text-[13px] text-slate-500">
            Manage rental bookings, returns and rental payments.
          </p>
        </div>

        <button
          className={`${btnPrimary} w-full min-[701px]:w-auto`}
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={17} />
          Create New Rental
        </button>
      </div>

      {/* SUMMARY */}

      <div className="grid grid-cols-2 gap-2.5 min-[701px]:gap-4 min-[1101px]:grid-cols-4">
        <SummaryCard
          icon={Package}
          tone="blue"
          label="Total Rental Revenue"
          value={money(rentalRevenue)}
          hint="Based on rental charges"
        />
        <SummaryCard
          icon={CalendarDays}
          tone="green"
          label="Active Rentals"
          value={activeCount}
          hint="Currently rented"
        />
        <SummaryCard
          icon={Clock}
          tone="blue"
          label="Upcoming Returns"
          value={upcomingCount}
          hint="Scheduled bookings"
        />
        <SummaryCard
          icon={AlertTriangle}
          tone="red"
          label="Overdue Rentals"
          value={overdueCount}
          hint="Require attention"
        />
      </div>

      {/* RENTAL LIST */}

      <section className="overflow-hidden rounded-[10px] border border-slate-200 bg-white">
        <div className="flex flex-col items-start justify-between gap-[15px] p-[17px] min-[701px]:flex-row min-[701px]:items-center min-[701px]:px-[22px] min-[701px]:py-[21px]">
          <div>
            <h3 className="text-base font-bold text-slate-800">All Rentals</h3>
            <p className="mt-[5px] text-xs text-slate-500">
              Track rental bookings and product returns.
            </p>
          </div>

          <button
            className={`${btnSecondary} w-full min-[701px]:w-auto`}
            onClick={exportCSV}
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        {/* TOOLBAR */}

        <div className="flex flex-col items-stretch justify-between gap-[15px] border-y border-slate-200 bg-slate-50 p-[13px] min-[701px]:flex-row min-[701px]:flex-wrap min-[701px]:items-center min-[701px]:px-[22px]">
          <div className="flex h-[38px] w-full max-w-full items-center gap-[9px] rounded-[7px] border border-slate-200 bg-white px-[11px] text-slate-400 focus-within:border-blue-600 focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.09)] min-[701px]:w-[290px]">
            <Search size={17} />

            <input
              type="search"
              placeholder="Search rental, customer or product..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full min-w-0 border-0 bg-transparent p-0 text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-[5px] overflow-x-auto pb-[3px] min-[701px]:flex-wrap min-[701px]:overflow-visible min-[701px]:pb-0">
            {filters.map((filter) => (
              <button
                key={filter}
                className={`shrink-0 cursor-pointer rounded-md border px-3 py-2 text-[11px] font-semibold transition duration-200 ${
                  activeFilter === filter
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-transparent bg-transparent text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                }`}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* TABLE */}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[1050px] border-collapse text-left">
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
              {filteredRentals.length > 0 ? (
                filteredRentals.map((rental) => (
                  <tr
                    key={rental.id}
                    className="hover:bg-slate-50 [&:last-child>td]:border-b-0"
                  >
                    <td className={`${tdClass} font-bold text-blue-600`}>
                      {rental.id}
                    </td>

                    <td className={`${tdClass} font-semibold text-slate-800`}>
                      {rental.customer}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {rental.product}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {rental.quantity}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {rental.startDate}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      {rental.returnDate}
                    </td>

                    <td className={`${tdClass} font-bold text-slate-800`}>
                      {money(rentalTotal(rental))}
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      <span
                        className={`inline-flex items-center rounded-[5px] px-[9px] py-[5px] text-[10px] font-bold ${
                          statusStyles[rental.status.toLowerCase()] || ""
                        }`}
                      >
                        {rental.status}
                      </span>
                    </td>

                    <td className={`${tdClass} text-slate-600`}>
                      <div className="flex items-center gap-1.5">
                        <button
                          className="flex size-[30px] cursor-pointer items-center justify-center rounded-md border-0 bg-slate-100 text-slate-600 transition duration-200 hover:bg-blue-100 hover:text-blue-600"
                          title="View details"
                          onClick={() => setSelectedRental(rental)}
                        >
                          <Eye size={16} />
                        </button>

                        {rental.status !== "Returned" && (
                          <button
                            className="flex size-[30px] cursor-pointer items-center justify-center rounded-md border-0 bg-green-50 text-green-700 transition duration-200 hover:bg-green-600 hover:text-white"
                            title="Record return"
                            onClick={() => setReturnRental(rental)}
                          >
                            <RotateCcw size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="9"
                    className="px-[15px] py-10 text-center text-xs text-slate-400"
                  >
                    No rental records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-200 p-[13px] text-[11px] text-slate-500 min-[701px]:px-[22px] min-[701px]:py-3.5">
          Showing {filteredRentals.length} of {rentals.length} rentals
        </div>
      </section>

      {/* RENTAL DETAILS MODAL */}

      {selectedRental && (
        <Modal
          title="Rental Details"
          subtitle={selectedRental.id}
          onClose={() => setSelectedRental(null)}
          closeOnBackdrop={false}
        >
          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-200 min-[481px]:grid-cols-2">
            {[
              ["Customer", selectedRental.customer],
              ["Phone", selectedRental.phone || "Not provided"],
              ["Product", selectedRental.product],
              ["Quantity", selectedRental.quantity],
              ["Start Date", selectedRental.startDate],
              ["Expected Return", selectedRental.returnDate],
              [
                "Rental Rate",
                `${money(selectedRental.rate)} / ${selectedRental.period || "Day"}`,
              ],
              ["Duration", selectedRental.duration],
              ["Total Rental Amount", money(rentalTotal(selectedRental))],
              ["Security Deposit", money(selectedRental.deposit)],
              ["Advance Paid", money(selectedRental.advance)],
              ["Status", selectedRental.status],
            ].map(([label, value]) => (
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

          <button
            className={`${btnPrimary} mt-5 w-full`}
            onClick={() => setSelectedRental(null)}
          >
            Close Details
          </button>
        </Modal>
      )}

      {/* CREATE RENTAL MODAL */}

      {showCreateModal && (
        <Modal
          title="Create New Rental"
          subtitle="Enter rental booking information."
          size="lg"
          onClose={() => setShowCreateModal(false)}
          closeOnBackdrop={false}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={handleCreateRental}
          >
            <FormGroup label="Customer Name *">
              <input
                required
                value={newRental.customer}
                onChange={setField("customer")}
                placeholder="Enter customer name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Phone Number">
              <input
                value={newRental.phone}
                onChange={setField("phone")}
                placeholder="Enter phone number"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Product Name *">
              <input
                required
                value={newRental.product}
                onChange={setField("product")}
                placeholder="Enter product name"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Quantity *">
              <input
                required
                type="number"
                min="1"
                value={newRental.quantity}
                onChange={setField("quantity")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Start Date *">
              <input
                required
                type="date"
                value={newRental.startDate}
                onChange={setField("startDate")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Expected Return Date *">
              <input
                required
                type="date"
                min={newRental.startDate}
                value={newRental.returnDate}
                onChange={setField("returnDate")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Rental Duration *">
              <input
                required
                type="number"
                min="1"
                value={newRental.duration}
                onChange={setField("duration")}
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Rental Period">
              <select
                value={newRental.period}
                onChange={setField("period")}
                className={formInput}
              >
                <option>Hourly</option>
                <option>Daily</option>
                <option>Weekly</option>
                <option>Monthly</option>
              </select>
            </FormGroup>

            <FormGroup label="Rate (₹) *">
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={newRental.rate}
                onChange={setField("rate")}
                placeholder="Rental rate per period"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Security Deposit (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={newRental.deposit}
                onChange={setField("deposit")}
                placeholder="Security deposit"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Advance Payment (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={newRental.advance}
                onChange={setField("advance")}
                placeholder="Advance amount"
                className={formInput}
              />
            </FormGroup>

            <div className="col-span-full flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-3 min-[481px]:flex-row min-[481px]:justify-end">
              <button
                type="button"
                className={`${btnSecondary} w-full min-[481px]:w-auto`}
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={`${btnPrimary} w-full min-[481px]:w-auto`}
              >
                Create Rental
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* RETURN CONFIRMATION */}

      {returnRental && (
        <Modal size="sm" closeOnBackdrop={false} className="text-center">
          <div className="mx-auto mb-[15px] flex size-[55px] items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <RotateCcw size={25} />
          </div>

          <h3 className="text-[19px] font-bold text-slate-800">
            Confirm Rental Return
          </h3>

          <p className="mt-3 mb-[22px] text-[13px] leading-[1.7] text-slate-500">
            Mark <strong>{returnRental.product}</strong> rented by{" "}
            <strong>{returnRental.customer}</strong> as returned?
          </p>

          <div className="flex flex-col-reverse justify-center gap-2.5 min-[481px]:flex-row">
            <button
              className={`${btnSecondary} w-full min-[481px]:w-auto`}
              onClick={() => setReturnRental(null)}
            >
              Cancel
            </button>

            <button
              className={`${btnPrimary} w-full min-[481px]:w-auto`}
              onClick={completeReturn}
            >
              Confirm Return
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}