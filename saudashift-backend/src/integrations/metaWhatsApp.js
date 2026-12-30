// Sends an approved template with 5 values: {{1}} name, {{2}} shop, {{3}} number, {{4}} amount, {{5}} date.
// Name each template saudashift_<event> in lower case, for example saudashift_receipt.
export async function sendTemplate(env, { event, phone, values }) {
  const res = await fetch(`https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.WHATSAPP_TOKEN}` },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: `91${phone.replace(/\D/g, "").slice(-10)}`, type: "template",
      template: {
        name: `saudashift_${event.toLowerCase()}`, language: { code: "en" },
        components: [{ type: "body", parameters: ["name", "shop", "number", "amount", "date"].map((key) => ({ type: "text", text: values[key] || "-" })) }],
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message ?? `Meta error ${res.status}`);
  return data.messages?.[0]?.id;
}