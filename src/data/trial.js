// Trial length comes from Super Admin > Platform Settings (14 days if not set)
export function trialDates() {
  let days = 14;
  try {
    days = Number(JSON.parse(localStorage.getItem("rentsell:platformSettings"))?.defaultTrialDays) || 14;
  } catch {
    // keep 14
  }
  const end = new Date();
  end.setDate(end.getDate() + days);
  return {
    startDate: new Date().toLocaleDateString("en-CA"),
    expiryDate: end.toLocaleDateString("en-CA"),
  };
}