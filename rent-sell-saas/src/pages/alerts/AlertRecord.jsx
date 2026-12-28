import { DetailRows } from "../../components/ui/common";
import { useAuth } from "../../context/AuthContext";
import WhatsAppButton from "../../components/ui/WhatsAppButton";
import { useStored } from "../../data/store";
import { initialCustomers, initialPayments, initialProducts, initialRentals, initialSales } from "../../data/sampleData";

import { Link } from "react-router-dom";
import { useServerSearch } from "../../data/serverSearch";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// Everything about the sale, rental or product that a notification points to
export default function AlertRecord({ reference }) {
  const { user } = useAuth();
  return user?.server ? <ServerRecord reference={reference} /> : <LocalRecord reference={reference} />;
}

function ServerRecord({ reference }) {
  const { loading, products, sales, rentals } = useServerSearch(true);
  const product = products.find((p) => p.code === reference);
  const sale = sales.find((s) => s.id === reference);
  const rental = rentals.find((r) => r.id === reference);
  const bill = sale ?? rental;
  if (!product && !bill) return <p className="text-xs text-slate-500">{loading ? "Loading…" : "Record not available."}</p>;

  const rows = product
    ? [["Product", product.name], ["Code", product.code], ["Category", product.category]]
    : [[sale ? "Sale" : "Rental", bill.id], ["Customer", bill.customer]];
  return (
    <>
      <DetailRows rows={rows} />
      <Link to={product ? "/products" : sale ? "/sales" : "/rentals"} className="text-xs font-semibold text-blue-600">
        Open the {product ? "Products" : sale ? "Sales" : "Rentals"} page
      </Link>
    </>
  );
}

function LocalRecord({ reference }) {
  const { isStaff } = useAuth();
  const [products] = useStored("products", initialProducts, "rent-sell-products-v1");
  const [sales] = useStored("sales", initialSales);
  const [rentals] = useStored("rentals", initialRentals);
  const [customers] = useStored("customers", initialCustomers);
  const [payments] = useStored("payments", initialPayments);

  const product = products.find((p) => p.code === reference);
  if (product) {
    return (
      <DetailRows
        rows={[
          ["Product", product.name],
          ["Code", product.code],
          ["Category", product.category],
          ["Brand", product.brand || "—"],
          ["Product Type", product.type],
          ["Quantity Left", product.quantity],
          ["Minimum Stock", product.minStock],
          !isStaff && ["Purchase Price", money(product.purchasePrice)],
          ["Selling Price", money(product.sellingPrice)],
          ["Rental Price", money(product.rentalPrice)],
        ].filter(Boolean)}
      />
    );
  }

  const rental = rentals.find((r) => r.id === reference);
  const record = rental || sales.find((s) => s.id === reference);
  if (!record) return null;

  const customer = customers.find((c) => c.name === record.customer);
  const history = payments.filter((p) => p.reference === record.id);

  return (
    <>
      <DetailRows
        rows={[
          ["Customer", record.customer],
          ["Phone", <span className="inline-flex items-center gap-1.5">{record.phone || customer?.phone || "—"}<WhatsAppButton phone={record.phone || customer?.phone} message={`Hello ${record.customer},\nRegarding ${record.id}: balance ₹${Math.max(0, record.total - record.paid)}.`} /></span>],
          ["Address", customer?.address || "—"],
          [rental ? "Booking Date" : "Invoice Date", record.date],
          ...(rental
            ? [
                ["Start Date", record.startDate],
                ["Return Date", record.returnDate],
                ["Deposit", money(record.deposit)],
              ]
            : []),
          ["Discount", money(record.discount)],
          ["Tax", money(record.tax)],
          ["Total", money(record.total)],
          ["Paid", money(record.paid)],
          ["Balance", money(Math.max(0, record.total - record.paid))],
        ]}
      />

      <h4 className="mt-4 mb-1 text-[13px] font-bold text-slate-800">Items</h4>
      {record.items.map((item, index) => (
        <div key={index} className="flex justify-between gap-4 border-b border-slate-100 py-2 text-xs text-slate-600">
          <span>{item.name} × {item.quantity}</span>
          <strong>{money(item.rate ?? item.price)}{rental ? " rate" : " each"}</strong>
        </div>
      ))}

      {history.length > 0 && (
        <>
          <h4 className="mt-4 mb-1 text-[13px] font-bold text-slate-800">Payment History</h4>
          {history.map((p) => (
            <div key={p.id} className="flex justify-between gap-4 border-b border-slate-100 py-2 text-xs text-slate-600">
              <span>{p.date} · {p.method} · {p.status}</span>
              <strong>{money(p.amount)}</strong>
            </div>
          ))}
        </>
      )}
    </>
  );
}