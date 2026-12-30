// Goes straight to WhatsApp: the app on a phone, WhatsApp Web on a computer
export function openWhatsApp(phone, text = "") {
  let to = String(phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (to.length === 10) to = `91${to}`;
  const query = `phone=${to}&text=${encodeURIComponent(text)}`;
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) window.location.href = `whatsapp://send?${query}`;
  else window.open(`https://web.whatsapp.com/send?${query}`, "_blank", "noopener");
}