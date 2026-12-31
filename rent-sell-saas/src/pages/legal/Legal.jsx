import { Link } from "react-router-dom";

// Fill in every [bracket], then have a lawyer check the text before going live
const DOCS = {
  privacy: {
    title: "Privacy Policy",
    sections: [
      ["Who we are", "SaudaShift is shop management software for businesses that sell and rent products. It is run by [legal name], [address]. Contact: [email], [phone]."],
      ["What we collect", "Owner and staff name, email, phone and role. Business details such as shop name, address, GSTIN, logo and branches. Records you enter: products, stock, sales, rentals, purchases, expenses, payments and suppliers. Your customers' name, phone, email, address and bills. Login sessions, one-time codes and activity logs."],
      ["Why we use it", "To run the service, sign you in, produce bills and reports, keep accounts secure, manage your plan and answer support requests. We do not sell personal data or use it for advertising."],
      ["Your customers' data", "The shop owner decides what customer data is entered and why, and we process it for the shop. Shop owners must tell their customers how their data is used and get any consent the law requires, including before sending WhatsApp messages."],
      ["Services that handle data", "Cloudflare (hosting, database and file storage) and Brevo (sign-in code emails). A WhatsApp button opens the chosen number and message in WhatsApp, under its own terms. These providers may process data outside India."],
      ["Cookies and browser storage", "We use a sign-in cookie and browser storage for your profile, selected branch and preferences. Owners and staff stay signed in until they log out or are inactive for up to 400 days. Use Log out all devices if a phone is lost."],
      ["How long we keep it", "Business records are kept while your account is active and for [period] after it closes, or longer where the law requires. Activity logs are deleted after 90 days. Expired sessions and codes are removed regularly."],
      ["Security", "Data is sent over encrypted connections. Passwords, codes and session tokens are stored as hashes, and each shop's records are kept separate. No system is completely secure. If a breach affects your data, we will notify you and the authorities as the law requires."],
      ["Your rights", "You may ask to see, correct or delete your personal data, withdraw consent or nominate another person to act for you. Customers of a shop should contact the shop first. Grievance contact: [name, email]. We will reply within [number] days. You may also complain to the Data Protection Board of India as the law allows."],
      ["Children and changes", "The service is for businesses and users aged 18 or over. We will tell you about important changes by email or in the app."],
    ],
  },
  terms: {
    title: "Terms of Service",
    sections: [
      ["Your account", "By creating an account you agree to these terms. Give accurate details and keep your email and devices secure. The owner is responsible for staff access and for what staff accounts do."],
      ["Plans and payment", "Basic: ₹499 per month, 2 staff, 1 branch. Plus: ₹999 per month, 5 staff, 5 branches and alerts. A free trial of [14] days may be offered once per shop. Pay by [UPI, cash or bank transfer]. Taxes: [included or extra]. Refunds: [refund rule]. When a subscription ends, Basic limits apply. We will give [number] days' notice of price changes."],
      ["Acceptable use", "Do not use the service for unlawful business, send unwanted messages, try to access another shop's data, or disrupt or copy the service."],
      ["Your data and ours", "Your business data belongs to you, and you permit us to process it to provide the service. The SaudaShift software and brand belong to us."],
      ["Bills and taxes", "You are responsible for checking prices, tax rates, GST details and every bill you issue. The software is not accounting, tax or legal advice."],
      ["Availability and liability", "We try to keep the service running but do not promise it will never be interrupted or free of errors. Keep your own copies of important records. To the extent the law allows, our total liability is limited to the fees you paid in the previous [3] months, and we are not liable for indirect losses such as lost profit."],
      ["Suspension and closing", "We may suspend accounts for non-payment or misuse. You may close your account at any time and ask for a copy of your data within [number] days."],
      ["Law and disputes", "Indian law applies. Courts in [city] have jurisdiction, subject to any rights the law gives you."],
    ],
  },
};

export default function Legal({ type }) {
  const { title, sections } = DOCS[type];
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-slate-700">
      <Link to="/login" className="text-sm font-semibold text-blue-600">← Back</Link>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">SaudaShift {title}</h1>
      <p className="text-sm text-slate-500">Last updated: [date]</p>
      {sections.map(([heading, text]) => (
        <section key={heading} className="mt-6">
          <h2 className="text-base font-bold text-slate-900">{heading}</h2>
          <p className="mt-2 text-sm leading-relaxed">{text}</p>
        </section>
      ))}
    </main>
  );
}