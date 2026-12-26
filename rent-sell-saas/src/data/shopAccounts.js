import { defaultSettings } from "./sampleData";
import { initialSubscriptions } from "./plans";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const EMPTY_LISTS = [
  "customers", "suppliers", "sales", "rentals", "purchases",
  "expenses", "payments", "staff", "customerActivities",
];

// A shop added by the super admin, on the Shops page or the Owners page.
// Email is checked first; the phone number is only a fallback.
function findRecord(email, phone) {
  const records = [
    ...read("rentsell:shops", []).map((s) => ({ ...s, shop: s.name, owner: s.owner })),
    ...read("rentsell:owners", []).map((o) => ({ ...o, owner: o.name })),
  ];
  return (
    records.find((r) => r.email?.toLowerCase() === email) ??
    (phone ? records.find((r) => r.phone === phone) : undefined)
  );
}

const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

// Gives the shop its assigned plan if it has no subscription yet
function addSubscription(record) {
  const list = read("rentsell:subscriptions", [...initialSubscriptions]);
  if (!record.plan || list.some((item) => item.status !== "Requested" && same(item.shop, record.shop))) return;
  list.push({
    id: `SUB${Date.now()}`, shop: record.shop, owner: record.owner, plan: record.plan,
    billingCycle: "Monthly", amount: 0, status: "Active", paymentStatus: "Pending",
    startDate: new Date().toLocaleDateString("en-CA"), expiryDate: "",
  });
  localStorage.setItem("rentsell:subscriptions", JSON.stringify(list));
}

// Finds (or creates) the shop for an owner's email or phone number.
// Returns "" for the first shop, which keeps the original data.
export function openOwnerShop(enteredEmail, phone) {
  const email = enteredEmail.toLowerCase();
  const record = findRecord(email, phone);
  const id = record?.email?.toLowerCase() || email;
  const name = record?.owner;

  if (record) addSubscription(record);

  const main = read("rentsell:mainOwner", null);
  const mainShop = read("rentsell:settings", defaultSettings).business.name;

  // An added shop is matched by its name, so it can never open another shop
  if (record ? same(record.shop, mainShop) : !main || main === id) {
    localStorage.setItem("rentsell:mainOwner", JSON.stringify(id));
    return { shopKey: "", name };
  }

  const shopKey = `shop-${id.replace(/[^a-z0-9]/g, "_")}`;
  const settingsKey = `rentsell:${shopKey}:settings`;
  let settings = read(settingsKey, null);

  if (!settings) {
    for (const list of [...EMPTY_LISTS, "products"]) localStorage.setItem(`rentsell:${shopKey}:${list}`, "[]");
    localStorage.setItem(`rentsell:${shopKey}:alert-state`, "{}");
    settings = {
      ...defaultSettings,
      business: { ...defaultSettings.business, email, phone: phone || "" },
    };
  }

  if (record) {
    settings.business = { ...settings.business, name: record.shop, owner: record.owner };
  }
  localStorage.setItem(settingsKey, JSON.stringify(settings));

  return { shopKey, name };
}

// Staff may belong to any shop, so look through every saved staff list
export function findStaff(email) {
  for (const key of Object.keys(localStorage)) {
    const match = key.match(/^rentsell:(shop-[^:]+):staff$/);
    if (!match) continue;
    const member = read(key, []).find((item) => item.email.toLowerCase() === email);
    if (member) return { member, shopKey: match[1] };
  }
  return null;
}
// Only owners the super admin has added may sign in (the first setup is open)
export function ownerProblem(entered) {
  const email = entered.trim().toLowerCase();
  const shops = read("rentsell:shops", []);
  const shop = shops.find((item) => item.email?.toLowerCase() === email);
  if (shop?.status === "Suspended") return "This shop is suspended. Contact the super admin.";
  if (shop) return "";
  const known = [read("rentsell:mainOwner", null), read("rentsell:settings", null)?.business?.email]
    .filter(Boolean)
    .map((item) => item.toLowerCase());
  const open = !known.length && !shops.some((item) => item.email);
  return open || known.includes(email) ? "" : "This email is not registered. Ask the super admin to add your shop.";
}