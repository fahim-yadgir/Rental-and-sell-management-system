import { index, unique, uniqueIndex } from "drizzle-orm/sqlite-core";
import { at, int, json, num, ref, str, notNegative, tenantTable } from "./helpers.js";
import { plans, shops, users } from "./platform.js";

const t_ = (name, columns, refs, extra) => tenantTable(name, columns, refs, extra, shops);
const optional = (name) => str(name).default("");
const userRef = (name) => str(name).references(() => users.id);

export const branches = t_("branches", { name: str("name"), address: optional("address"), phone: optional("phone") },
  {}, (t) => [unique().on(t.shopId, t.name)]);
export const staff = t_("staff", { userId: userRef("user_id"), permissions: json("permissions"), status: str("status").default("active") },
  {}, (t) => [unique().on(t.shopId, t.userId)]);
export const staffBranches = t_("staff_branches", { staffId: str("staff_id"), branchId: str("branch_id") },
  { staffId: staff, branchId: branches }, (t) => [unique().on(t.staffId, t.branchId)]);

export const subscriptions = t_("subscriptions", {
  planId: str("plan_id").references(() => plans.id), status: str("status"), startsAt: int("starts_at"), endsAt: int("ends_at"),
});
export const subscriptionPayments = t_("subscription_payments", {
  planId: str("plan_id").references(() => plans.id), subscriptionId: ref("subscription_id"), amountPaise: int("amount_paise"),
  status: str("status"), razorpayOrderId: str("razorpay_order_id").unique(), razorpayPaymentId: ref("razorpay_payment_id").unique(),
});

export const products = t_("products", {
  code: str("code"), name: str("name"), category: optional("category"), type: str("type"),
  salePricePaise: num("sale_price_paise"), rentPricePaise: num("rent_price_paise"), depositPaise: num("deposit_paise"),
  expiryDate: optional("expiry_date"), status: str("status").default("active"), extra: json("extra"),
}, {}, (t) => [unique().on(t.shopId, t.code)]);

const stock = () => ({ branchId: str("branch_id"), productId: str("product_id") });
const stockRefs = { branchId: branches, productId: products };

export const inventory = t_("inventory", { ...stock(), onHand: num("on_hand"), minStock: num("min_stock") }, stockRefs,
  (t) => [unique().on(t.branchId, t.productId), notNegative("inventory_on_hand_ck", t.onHand)]);
export const stockMovements = t_("stock_movements", { ...stock(), quantity: int("quantity"), reason: str("reason"), refId: optional("ref_id") }, stockRefs);
export const stockTransfers = t_("stock_transfers", { fromBranchId: str("from_branch_id"), toBranchId: str("to_branch_id"), productId: str("product_id"), quantity: int("quantity") },
  { fromBranchId: branches, toBranchId: branches, productId: products });

const contact = () => ({ name: str("name"), phone: optional("phone"), email: optional("email"), address: optional("address") });
export const customers = t_("customers", { ...contact(), whatsappConsent: num("whatsapp_consent") }, {},
  (t) => [index("customers_phone_idx").on(t.shopId, t.phone)]);
export const suppliers = t_("suppliers", { ...contact(), gstin: optional("gstin"), contactPerson: optional("contact_person") });
export const customerActivities = t_("customer_activities", { branchId: str("branch_id"), customerId: str("customer_id"), type: str("type"), note: optional("note"), actorUserId: userRef("actor_user_id") },
  { branchId: branches, customerId: customers });

const bill = () => ({
  branchId: str("branch_id"), number: str("number"), subtotalPaise: num("subtotal_paise"), discountPaise: num("discount_paise"),
  taxPaise: num("tax_paise"), totalPaise: num("total_paise"), paidPaise: num("paid_paise"), status: str("status"),
});
const billChecks = (name) => (t) => [unique().on(t.shopId, t.number), notNegative(`${name}_total_ck`, t.totalPaise), notNegative(`${name}_paid_ck`, t.paidPaise)];
const line = () => ({ productId: str("product_id"), quantity: int("quantity"), pricePaise: int("price_paise") });

export const sales = t_("sales", { ...bill(), customerId: ref("customer_id") }, { branchId: branches, customerId: customers }, billChecks("sales"));
export const saleItems = t_("sale_items", { saleId: str("sale_id"), ...line(), returnedQty: num("returned_qty") }, { saleId: sales, productId: products });
export const saleReturns = t_("sale_returns", { branchId: str("branch_id"), saleId: str("sale_id"), items: json("items"), amountPaise: int("amount_paise"), reason: optional("reason") },
  { branchId: branches, saleId: sales });

export const rentals = t_("rentals", { ...bill(), customerId: str("customer_id"), startDate: str("start_date"), dueDate: str("due_date"), depositPaise: num("deposit_paise"), lateFeePaise: num("late_fee_paise") },
  { branchId: branches, customerId: customers }, billChecks("rentals"));
export const rentalItems = t_("rental_items", { rentalId: str("rental_id"), ...line(), returnedQty: num("returned_qty") }, { rentalId: rentals, productId: products });
export const rentalEvents = t_("rental_events", { branchId: str("branch_id"), rentalId: str("rental_id"), type: str("type"), data: json("data") },
  { branchId: branches, rentalId: rentals });

export const purchases = t_("purchases", { ...bill(), supplierId: str("supplier_id"), date: optional("date") }, { branchId: branches, supplierId: suppliers }, billChecks("purchases"));
export const purchaseItems = t_("purchase_items", { purchaseId: str("purchase_id"), ...line() }, { purchaseId: purchases, productId: products });
export const expenses = t_("expenses", { branchId: str("branch_id"), category: str("category"), amountPaise: int("amount_paise"), date: str("date"),
  title: optional("title"), reference: optional("reference"), notes: optional("note"), productId: ref("product_id") },
  { branchId: branches, productId: products }, (t) => [notNegative("expenses_amount_ck", t.amountPaise)]);
export const payments = t_("payments", {
  branchId: str("branch_id"), direction: str("direction"), refType: str("ref_type"), refId: str("ref_id"), amountPaise: int("amount_paise"),
  method: str("method"), kind: str("kind"), note: optional("note"), party: optional("party"), reference: optional("reference"), collectedBy: ref("collected_by"), verifiedAt: at("verified_at"),
}, { branchId: branches }, (t) => [notNegative("payments_amount_ck", t.amountPaise), index("payments_ref_idx").on(t.shopId, t.refType, t.refId)]);

export const files = t_("files", { r2Key: str("r2_key").unique(), type: str("type"), size: int("size"), uploadedBy: userRef("uploaded_by") });
export const invoices = t_("invoices", { branchId: str("branch_id"), refType: str("ref_type"), refId: str("ref_id"), number: str("number"), fileId: ref("file_id") },
  { branchId: branches, fileId: files }, (t) => [unique().on(t.shopId, t.number)]);

export const whatsappConfigs = t_("whatsapp_configs", { mode: str("mode"), phoneNumberId: optional("phone_number_id"), tokenEncrypted: optional("token_encrypted"), automation: json("automation") },
  {}, (t) => [unique().on(t.shopId)]);
export const whatsappTemplates = t_("whatsapp_templates", { event: str("event"), name: str("name"), language: str("language"), status: str("status") },
  {}, (t) => [unique().on(t.shopId, t.event, t.language)]);
export const whatsappMessages = t_("whatsapp_messages", {
  branchId: str("branch_id"), event: str("event"), toPhone: str("to_phone"), dedupeKey: str("dedupe_key"),
  metaMessageId: optional("meta_message_id"), status: str("status"), costPaise: num("cost_paise"), error: optional("error"),
}, { branchId: branches }, (t) => [unique().on(t.shopId, t.dedupeKey), index("wa_meta_idx").on(t.metaMessageId)]);
export const whatsappWallets = t_("whatsapp_wallets", { balancePaise: num("balance_paise") }, {},
  (t) => [unique().on(t.shopId), notNegative("wallet_balance_ck", t.balancePaise)]);
export const whatsappWalletTransactions = t_("whatsapp_wallet_transactions", {
  type: str("type"), amountPaise: int("amount_paise"), reference: str("reference").unique(), status: str("status"),
  razorpayOrderId: ref("razorpay_order_id"), razorpayPaymentId: ref("razorpay_payment_id"),
}, {}, (t) => [uniqueIndex("wallet_order_uq").on(t.razorpayOrderId)]);

export const notifications = t_("notifications", { branchId: str("branch_id"), type: str("type"), dedupeKey: str("dedupe_key"), message: str("message"), readAt: at("read_at") },
  { branchId: branches }, (t) => [unique().on(t.shopId, t.dedupeKey)]);
export const activityLogs = t_("activity_logs", { userId: userRef("user_id"), action: str("action"), meta: json("meta") });
export const supportTickets = t_("support_tickets", { subject: str("subject"), status: str("status").default("open"), priority: str("priority").default("normal") });
export const supportMessages = t_("support_messages", { ticketId: str("ticket_id"), userId: userRef("user_id"), body: str("body") }, { ticketId: supportTickets });