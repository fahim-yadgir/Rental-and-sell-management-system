import { useStored } from "./store";

export const defaultWaConfig = {
  metaFee: 0.14, serviceFee: 0.19, lowBalance: 100, plus: true, pro: true,
  templates: {},
};

export const events = [
  ["booking", "Booking Confirmation", "When a rental booking is created."],
  ["payment", "Payment Confirmation", "When a customer makes a payment."],
  ["pickup", "Pickup Confirmation", "When a customer receives the rented product."],
  ["returnDue", "Return Reminder", "Before the rental return date."],
  ["overdue", "Overdue Reminder", "When a rental product is not returned on time."],
  ["receipt", "Sales Receipt", "When a customer purchases a product."],
  ["invoice", "Invoice Notification", "When an invoice is generated."],
  ["refund", "Deposit Refund Confirmation", "When a security deposit is refunded."],
  ["cancel", "Booking Cancellation", "When a booking is cancelled."],
];

export const money = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// Replace these two stores with backend calls later. Keys are per shop.
export function useWallet(shop) {
  const [config] = useStored("waConfig", defaultWaConfig);
  const [wallets] = useStored("waWallets", {});
  const wallet = wallets[shop] ?? { balance: 0, tx: [] };
  const rate = config.metaFee + config.serviceFee;
  return {
    config, rate, ...wallet,
    remaining: rate > 0 ? Math.floor(wallet.balance / rate + 1e-9) : 0,
    low: wallet.balance < config.lowBalance,
  };
}