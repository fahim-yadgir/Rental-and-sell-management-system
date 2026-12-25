import { useMemo, useState } from "react";
import {
  Plus,
  Download,
  Eye,
  MessageCircle,
  Clock,
  CheckCircle,
  AlertCircle,
  Send,
  Headphones,
} from "lucide-react";
import { useStored } from "../../data/store";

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
  textareaClass,
} from "../../components/ui/common";

const initialTickets = [
  {
    id: "SUP-1001",
    subject: "Unable to access dashboard",
    shop: "Tech World",
    owner: "Rahul Sharma",
    email: "rahul@example.com",
    category: "Technical",
    priority: "High",
    status: "Open",
    date: "2026-12-20",
    description:
      "I am unable to access my shop dashboard after logging in. The page keeps loading.",
    replies: [],
  },
  {
    id: "SUP-1002",
    subject: "Subscription payment issue",
    shop: "Modern Furniture",
    owner: "Amit Patil",
    email: "amit@example.com",
    category: "Billing",
    priority: "Medium",
    status: "In Progress",
    date: "2026-12-19",
    description:
      "My subscription payment was deducted but the plan is still showing as inactive.",
    replies: [
      {
        sender: "Support Team",
        message: "We are checking the payment status with the payment provider.",
        date: "2026-12-19",
      },
    ],
  },
  {
    id: "SUP-1003",
    subject: "Request to upgrade subscription",
    shop: "Camera House",
    owner: "Sameer Khan",
    email: "sameer@example.com",
    category: "Subscription",
    priority: "Low",
    status: "Resolved",
    date: "2026-12-17",
    description:
      "I would like to upgrade my current Basic plan to the Plus plan.",
    replies: [
      {
        sender: "Support Team",
        message: "Your upgrade request has been completed.",
        date: "2026-12-18",
      },
    ],
  },
  {
    id: "SUP-1004",
    subject: "Inventory data not loading",
    shop: "Tool Rental Hub",
    owner: "Vijay More",
    email: "vijay@example.com",
    category: "Technical",
    priority: "High",
    status: "Open",
    date: "2026-12-16",
    description: "My inventory page is not displaying all the products.",
    replies: [],
  },
  {
    id: "SUP-1005",
    subject: "Invoice format request",
    shop: "Event Solutions",
    owner: "Rohit Joshi",
    email: "rohit@example.com",
    category: "General",
    priority: "Low",
    status: "Closed",
    date: "2026-12-14",
    description: "I want to know whether I can customize my invoice format.",
    replies: [
      {
        sender: "Support Team",
        message: "Invoice customization is available in your settings.",
        date: "2026-12-15",
      },
    ],
  },
];

const emptyForm = () => ({
  subject: "",
  shop: "",
  owner: "",
  email: "",
  category: "Technical",
  priority: "Medium",
  description: "",
});

const statuses = ["Open", "In Progress", "Resolved", "Closed"];
const priorities = ["High", "Medium", "Low"];
const categories = ["Technical", "Billing", "Subscription", "General", "Complaint"];

const tableHeadings = [
  "Ticket",
  "Shop / Owner",
  "Category",
  "Priority",
  "Date",
  "Status",
  "Action",
];

// Value -> StatusBadge tone (see common.jsx)
const priorityTone = { High: "red", Medium: "amber", Low: "slate" };
const statusTone = {
  Open: "blue",
  "In Progress": "amber",
  Resolved: "green",
  Closed: "slate",
};

const today = () => new Date().toISOString().slice(0, 10);

const viewButton =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-md border-0 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-600 transition duration-200 hover:bg-blue-600 hover:text-white";

export default function Support() {
  const [tickets, setTickets] = useStored("supportTickets", initialTickets);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [reply, setReply] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const setField = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const filteredTickets = useMemo(() => {
    const text = search.toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSearch =
        ticket.id.toLowerCase().includes(text) ||
        ticket.subject.toLowerCase().includes(text) ||
        ticket.shop.toLowerCase().includes(text) ||
        ticket.owner.toLowerCase().includes(text);

      const matchesStatus =
        statusFilter === "All" || ticket.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" || ticket.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tickets, search, statusFilter, priorityFilter]);

  const openCount = tickets.filter((t) => t.status === "Open").length;
  const progressCount = tickets.filter((t) => t.status === "In Progress").length;
  const resolvedCount = tickets.filter(
    (t) => t.status === "Resolved" || t.status === "Closed"
  ).length;

  // Updates the ticket in the list and, if it is open in the modal, there too.
  const updateTicket = (id, updates) => {
    setTickets((current) =>
      current.map((ticket) =>
        ticket.id === id ? { ...ticket, ...updates } : ticket
      )
    );

    setSelectedTicket((current) =>
      current?.id === id ? { ...current, ...updates } : current
    );
  };

  const createTicket = (event) => {
    event.preventDefault();

    const newTicket = {
      ...form,
      id: `SUP-${1000 + tickets.length + 1}`,
      status: "Open",
      date: today(),
      replies: [],
    };

    setTickets((current) => [newTicket, ...current]);
    setShowCreateModal(false);
    setForm(emptyForm());
  };

  const sendReply = () => {
    if (!reply.trim() || !selectedTicket) return;

    const newReply = {
      sender: "Support Team",
      message: reply.trim(),
      date: today(),
    };

    updateTicket(selectedTicket.id, {
      replies: [...selectedTicket.replies, newReply],
      status:
        selectedTicket.status === "Open" ? "In Progress" : selectedTicket.status,
    });

    setReply("");
  };

  const exportCSV = () => {
    const headers = [
      "Ticket ID",
      "Subject",
      "Shop",
      "Owner",
      "Email",
      "Category",
      "Priority",
      "Status",
      "Date",
    ];

    const rows = filteredTickets.map((ticket) => [
      ticket.id,
      ticket.subject,
      ticket.shop,
      ticket.owner,
      ticket.email,
      ticket.category,
      ticket.priority,
      ticket.status,
      ticket.date,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "support-tickets.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const detailRows = selectedTicket
    ? [
        ["Shop", selectedTicket.shop],
        ["Owner", selectedTicket.owner],
        ["Email", selectedTicket.email],
        ["Category", selectedTicket.category],
        ["Priority", selectedTicket.priority],
        ["Submitted", selectedTicket.date],
      ]
    : [];

  return (
    <div className={pageStack}>
      {/* HEADER */}

      <PageHeader
        title="Support & Complaints"
        subtitle="Manage shop owner requests, technical issues and complaints."
      >
        <button type="button" className={btnSecondary} onClick={exportCSV}>
          <Download size={16} />
          Export
        </button>

        <button
          type="button"
          className={btnPrimary}
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={16} />
          Create Ticket
        </button>
      </PageHeader>

      {/* DEMO NOTICE */}

      <div className="flex items-start gap-3 rounded-[10px] border border-blue-100 bg-blue-50 p-3.5 text-blue-600">
        <Headphones size={19} className="shrink-0" />
        <div>
          <strong className="text-xs text-slate-800">Support centre</strong>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
            These are frontend demo tickets. Real support messages and replies
            will need backend storage and notifications.
          </p>
        </div>
      </div>

      {/* STATS */}

      <SummaryGrid>
        <SummaryCard
          icon={MessageCircle}
          tone="blue"
          label="Total Tickets"
          value={tickets.length}
          hint="All support requests"
        />
        <SummaryCard
          icon={AlertCircle}
          tone="red"
          label="Open Tickets"
          value={openCount}
          hint="Waiting for attention"
        />
        <SummaryCard
          icon={Clock}
          tone="amber"
          label="In Progress"
          value={progressCount}
          hint="Currently being handled"
        />
        <SummaryCard
          icon={CheckCircle}
          tone="green"
          label="Resolved / Closed"
          value={resolvedCount}
          hint="Completed requests"
        />
      </SummaryGrid>

      {/* TICKETS TABLE */}

      <section className={panelClass}>
        <PanelHeading
          title="Support Tickets"
          subtitle="View and manage all submitted support requests."
          badge={`${filteredTickets.length} tickets`}
        />

        <div className={toolbarClass}>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search ticket, shop or owner..."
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
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className={selectClass}
          >
            <option value="All">All Priorities</option>
            {priorities.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </div>

        <TableWrap minWidth={820} headings={tableHeadings}>
          {filteredTickets.length > 0 ? (
            filteredTickets.map((ticket) => (
              <tr key={ticket.id} className={rowClass}>
                <td className={tdClass}>
                  <strong className="block text-xs text-blue-600">
                    {ticket.id}
                  </strong>
                  <span className="text-[11px] text-slate-500">
                    {ticket.subject}
                  </span>
                </td>

                <td className={tdClass}>
                  <strong className="block text-xs text-slate-800">
                    {ticket.shop}
                  </strong>
                  <span className="text-[11px] text-slate-500">
                    {ticket.owner}
                  </span>
                </td>

                <td className={`${tdClass} text-slate-600`}>
                  {ticket.category}
                </td>

                <td className={tdClass}>
                  <StatusBadge tone={priorityTone[ticket.priority] || "slate"}>
                    {ticket.priority}
                  </StatusBadge>
                </td>

                <td className={`${tdClass} text-slate-600`}>{ticket.date}</td>

                <td className={tdClass}>
                  <StatusBadge tone={statusTone[ticket.status] || "slate"}>
                    {ticket.status}
                  </StatusBadge>
                </td>

                <td className={tdClass}>
                  <button
                    type="button"
                    className={viewButton}
                    onClick={() => {
                      setSelectedTicket(ticket);
                      setReply("");
                    }}
                  >
                    <Eye size={15} />
                    View
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={tableHeadings.length}
                className="px-[15px] py-10 text-center text-xs text-slate-400"
              >
                No support tickets found.
              </td>
            </tr>
          )}
        </TableWrap>
      </section>

      {/* TICKET DETAILS MODAL */}

      {selectedTicket && (
        <Modal
          title={selectedTicket.subject}
          subtitle={selectedTicket.id}
          size="lg"
          onClose={() => setSelectedTicket(null)}
        >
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

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <span className="text-[11px] text-slate-500">
              Complaint / Request
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {selectedTicket.description}
            </p>
          </div>

          <div className="mt-4">
            <FormGroup label="Ticket Status">
              <select
                value={selectedTicket.status}
                onChange={(event) =>
                  updateTicket(selectedTicket.id, { status: event.target.value })
                }
                className={formInput}
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </FormGroup>
          </div>

          <div className="mt-5">
            <h3 className="mb-2.5 text-[13px] font-bold text-slate-800">
              Conversation
            </h3>

            {selectedTicket.replies.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {selectedTicket.replies.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-lg border border-blue-100 bg-blue-50 p-3"
                  >
                    <strong className="text-[11px] text-slate-800">
                      {item.sender}
                    </strong>
                    <p className="my-1.5 text-xs leading-relaxed text-slate-700">
                      {item.message}
                    </p>
                    <small className="text-[10px] text-slate-400">
                      {item.date}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No replies have been added yet.
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <textarea
              rows={3}
              placeholder="Write a support reply..."
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              className={textareaClass}
            />

            <button
              type="button"
              className={`${btnPrimary} self-end disabled:cursor-not-allowed disabled:opacity-50`}
              onClick={sendReply}
              disabled={!reply.trim()}
            >
              <Send size={15} />
              Send Reply
            </button>
          </div>
        </Modal>
      )}

      {/* CREATE TICKET MODAL */}

      {showCreateModal && (
        <Modal
          title="Create Support Ticket"
          subtitle="Add a new support request."
          size="lg"
          onClose={() => setShowCreateModal(false)}
        >
          <form
            className="grid grid-cols-1 gap-4 min-[481px]:grid-cols-2"
            onSubmit={createTicket}
          >
            <FormGroup label="Subject *">
              <input
                required
                value={form.subject}
                onChange={setField("subject")}
                placeholder="Enter ticket subject"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Shop Name *">
              <input
                required
                value={form.shop}
                onChange={setField("shop")}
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
                placeholder="Enter email"
                className={formInput}
              />
            </FormGroup>

            <FormGroup label="Category">
              <select
                value={form.category}
                onChange={setField("category")}
                className={formInput}
              >
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </FormGroup>

            <FormGroup label="Priority">
              <select
                value={form.priority}
                onChange={setField("priority")}
                className={formInput}
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </FormGroup>

            <div className="col-span-full">
              <FormGroup label="Description *">
                <textarea
                  required
                  rows={4}
                  value={form.description}
                  onChange={setField("description")}
                  placeholder="Describe the issue or request..."
                  className={textareaClass}
                />
              </FormGroup>
            </div>

            <FormActions
              onCancel={() => setShowCreateModal(false)}
              submitLabel="Create Ticket"
            />
          </form>
        </Modal>
      )}
    </div>
  );
}