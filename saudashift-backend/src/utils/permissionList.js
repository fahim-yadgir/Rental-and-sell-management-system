// Matches STAFF_MODULES in the React app
const crud = ["view", "create", "edit"];

export const MODULES = {
  dashboard: ["view"], products: crud, sales: [...crud, "collectPayment"],
  rentals: [...crud, "collectPayment", "returnRental"], customers: crud, purchases: crud,
  expenses: crud, payments: crud, reports: ["view"], notifications: ["view"],
};
