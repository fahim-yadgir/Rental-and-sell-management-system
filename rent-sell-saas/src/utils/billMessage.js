// The ready message for a sale or rental, chosen by its condition
const rupees = (value) => `₹${Math.round((Number(value) || 0) * 100) / 100}`;

export function billMessage(bill, rental = false) {
  const due = Math.max(0, Number(bill.total) - Number(bill.paid));
  const daysLeft = rental && bill.returnDate
    ? Math.round((new Date(bill.returnDate) - new Date(new Date().toLocaleDateString("en-CA"))) / 86_400_000)
    : null;
  const open = rental && !bill.returned && !bill.cancelled;

  let title = "Thank you";
  let line = rental ? "Thank you for booking with us." : "Thank you for shopping with us.";
  if (bill.cancelled || bill.status === "cancelled") {
    title = "Cancellation";
    line = `Your ${rental ? "booking" : "bill"} ${bill.id} has been cancelled.`;
  } else if (open && daysLeft < 0) {
    title = "Overdue";
    line = `⚠️ The return date was ${bill.returnDate}. It is ${-daysLeft} day(s) overdue. Please return the items.`;
  } else if (open && daysLeft <= 2) {
    title = "Return reminder";
    line = `⏰ Please return the items ${daysLeft === 0 ? "today" : `in ${daysLeft} day(s)`} (${bill.returnDate}).`;
  } else if (due > 0) {
    title = "Payment due";
    line = `Your payment of ${rupees(due)} is pending. Please pay soon.`;
  }

  const message = [
    `Hello ${bill.customer},`,
    line,
    "",
    `📋 *${rental ? "Rental" : "Bill"} details:*`,
    `• Number: ${bill.id}`,
    `• Items: ${bill.items.map((item) => `${item.name} x ${item.quantity}`).join(", ")}`,
    ...(rental ? [`• Return date: ${bill.returnDate}`] : []),
    `• Total: ${rupees(bill.total)}`,
    ...(title === "Cancellation" ? [] : [`• Paid: ${rupees(bill.paid)}`, `• Balance: ${rupees(due)}`]),
    "",
    "Thank you! 🙏",
  ].join("\n");

  return { title, message };
}