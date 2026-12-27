import { useServerProducts } from "../../data/serverProducts";
import { askConfirm } from "../../components/ui/Confirm";
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowDownToLine,
  Boxes,
  Check,
  CirclePlus,
  Edit3,
  Filter,
  Layers3,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

import {
  btnPrimary,
  btnSecondary,
  btnDanger,
  eyebrow,
} from "../../components/ui/classes";
import { useStored } from "../../data/store";
import { initialProducts, initialRentals } from "../../data/sampleData";
import { rentedUnits } from "../../data/shop";

const STORAGE_KEY = "rent-sell-products-v1";

const emptyForm = {
  expiryDate: "",
  name: "",
  code: "",
  category: "",
  brand: "",
  type: "Both",
  purchasePrice: "",
  sellingPrice: "",
  rentalPrice: "",
  quantity: "",
  minStock: "2",
  customFields: [],
};

/* ---------- Tailwind class constants ---------- */

const typeStyles = {
  both: "bg-blue-50 text-blue-600",
  sell: "bg-green-50 text-green-700",
  rent: "bg-violet-50 text-violet-600",
};

const stockStyles = {
  "In stock": { text: "text-green-600", dot: "bg-green-500" },
  "Low stock": { text: "text-amber-600", dot: "bg-amber-500" },
  "Out of stock": { text: "text-red-600", dot: "bg-red-500" },
};

const tableHeadings = [
  "PRODUCT",
  "CATEGORY / BRAND",
  "TYPE",
  "SELLING PRICE",
  "RENTAL PRICE",
  "STOCK",
  "STATUS",
  "ACTIONS",
];

const thClass =
  "border-b border-slate-200 bg-slate-50 p-[13px] text-left text-[10px] font-semibold whitespace-nowrap text-slate-500";

const tdClass =
  "border-b border-slate-100 p-[13px] align-middle text-[11px] whitespace-nowrap text-slate-600";

const fieldInput =
  "h-[39px] w-full rounded-md border border-slate-200 bg-white px-[11px] text-[11px] font-normal text-slate-700 outline-0 placeholder:text-slate-400 focus:border-blue-300 focus:shadow-[0_0_0_3px_rgba(37,99,235,0.08)]";

const filterSelect =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-normal text-slate-700 outline-0 focus:border-blue-300 min-[601px]:w-auto min-[601px]:min-w-[160px]";

const rowAction =
  "grid size-[30px] cursor-pointer place-items-center rounded-md border-0 bg-transparent text-slate-500";

const modalShadow = "shadow-[0_20px_70px_rgba(15,23,42,0.2)]";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

function downloadCSV(products) {
  const headers = [
    "Product ID",
    "Product Name",
    "Product Code",
    "Category",
    "Brand",
    "Type",
    "Purchase Price",
    "Selling Price",
    "Rental Price",
    "Quantity",
    "Minimum Stock",
  ];

  const rows = products.map((p) => [
    p.id,
    p.name,
    p.code,
    p.category,
    p.brand,
    p.type,
    p.purchasePrice,
    p.sellingPrice,
    p.rentalPrice,
    p.quantity,
    p.minStock,
  ]);

  const csv = [headers, ...rows]
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "products-inventory.csv";
  link.click();
  URL.revokeObjectURL(url);
}

/* ---------- Small presentational helpers ---------- */

const statTones = {
  blue: "bg-blue-50 text-blue-600",
  warning: "bg-amber-50 text-amber-600",
  danger: "bg-red-50 text-red-600",
};

function StatCard({ icon: Icon, tone = "blue", label, value, hint }) {
  return (
    <article className="relative rounded-[9px] border border-slate-200 bg-white p-3.5 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_5px_18px_rgba(15,23,42,0.05)] min-[601px]:p-[19px]">
      <div
        className={`grid size-[38px] place-items-center rounded-lg ${statTones[tone]}`}
      >
        <Icon size={19} />
      </div>
      <span className="mt-3 mb-[5px] block text-[11px] text-slate-500">
        {label}
      </span>
      <strong className="block text-[21px] font-[750] tracking-[-0.7px] text-slate-900 min-[601px]:text-[25px]">
        {value}
      </strong>
      <small className="mt-1.5 block text-[10px] text-slate-400">{hint}</small>
    </article>
  );
}

function SectionTitle({ icon: Icon, first = false, children }) {
  return (
    <div
      className={`mb-3.5 flex items-center gap-2 text-xs font-bold text-slate-700 ${
        first ? "mt-1" : "mt-[23px]"
      }`}
    >
      <Icon size={16} className="text-blue-600" />
      {children}
    </div>
  );
}

function Field({ label, required = false, full = false, children }) {
  return (
    <label
      className={`flex flex-col gap-[7px] text-[11px] font-semibold text-slate-600 ${
        full ? "min-[601px]:col-span-2" : ""
      }`}
    >
      <span>
        {label}
        {required && <b className="ml-1 text-red-600">*</b>}
      </span>
      {children}
    </label>
  );
}

export default function Products() {
  const { isStaff } = useAuth(); // staff can only view
  const [localProducts, setProducts] = useStored("products", initialProducts, STORAGE_KEY);
  const [rentals] = useStored("rentals", initialRentals);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortBy, setSortBy] = useState("name");
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [customKey, setCustomKey] = useState("");
  const [customValue, setCustomValue] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState("");
  // Signed-in owners use the backend; demo sessions keep browser storage
  const server = useServerProducts(setToast);
  const products = server.active ? server.products : localProducts;

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
    [products]
  );

  const brands = useMemo(
    () => [...new Set(products.map((p) => p.brand).filter(Boolean))].sort(),
    [products]
  );

  const totalQuantity = products.reduce(
    (sum, product) => sum + Number(product.quantity || 0),
    0
  );

  const lowStockCount = products.filter(
    (p) => p.quantity > 0 && p.quantity <= p.minStock
  ).length;

  const outOfStockCount = products.filter((p) => p.quantity === 0).length;

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (search.trim()) {
      const term = search.toLowerCase();
      result = result.filter((p) =>
        [p.name, p.code, p.category, p.brand, p.id]
          .join(" ")
          .toLowerCase()
          .includes(term)
      );
    }

    if (filter === "Sell") {
      result = result.filter((p) => p.type === "Sell" || p.type === "Both");
    } else if (filter === "Rent") {
      result = result.filter((p) => p.type === "Rent" || p.type === "Both");
    } else if (filter === "Low Stock") {
      result = result.filter(
        (p) => p.quantity > 0 && p.quantity <= p.minStock
      );
    } else if (filter === "Out of Stock") {
      result = result.filter((p) => p.quantity === 0);
    }

    if (categoryFilter !== "All") {
      result = result.filter((p) => p.category === categoryFilter);
    }

    result.sort((a, b) => {
      if (sortBy === "quantity") return b.quantity - a.quantity;
      if (sortBy === "price") return b.sellingPrice - a.sellingPrice;
      return a.name.localeCompare(b.name);
    });

    return result;
  }, [products, search, filter, categoryFilter, sortBy]);

  const openAddForm = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (product) => {
    setEditingProduct(product);
    setForm({
      ...product,
      purchasePrice: String(product.purchasePrice ?? ""),
      sellingPrice: String(product.sellingPrice ?? ""),
      rentalPrice: String(product.rentalPrice ?? ""),
      quantity: String(product.quantity ?? ""),
      minStock: String(product.minStock ?? "2"),
      expiryDate: product.expiryDate ?? "",
      customFields: product.customFields || [],
    });
    setShowForm(true);
  };

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const addCustomField = () => {
    if (!customKey.trim() || !customValue.trim()) return;

    setForm((current) => ({
      ...current,
      customFields: [
        ...current.customFields,
        { key: customKey.trim(), value: customValue.trim() },
      ],
    }));

    setCustomKey("");
    setCustomValue("");
  };

  const removeCustomField = (index) => {
    setForm((current) => ({
      ...current,
      customFields: current.customFields.filter((_, i) => i !== index),
    }));
  };

  const saveProduct = async (event) => {
    event.preventDefault();

    if (!form.name.trim() || !form.category.trim()) {
      setToast("Product name and category are required.");
      return;
    }

    if (
      form.type === "Sell" &&
      Number(form.sellingPrice) <= 0
    ) {
      setToast("Enter a valid selling price.");
      return;
    }

    if (
      form.type === "Rent" &&
      Number(form.rentalPrice) <= 0
    ) {
      setToast("Enter a valid rental price.");
      return;
    }

    if (
      form.type === "Both" &&
      (Number(form.sellingPrice) <= 0 || Number(form.rentalPrice) <= 0)
    ) {
      setToast("Enter both selling and rental prices.");
      return;
    }

    const product = {
      ...form,
      id: editingProduct?.id || `PRD-${Date.now().toString().slice(-6)}`,
      name: form.name.trim(),
      code: form.code.trim(),
      category: form.category.trim(),
      brand: form.brand.trim(),
      purchasePrice: Number(form.purchasePrice || 0),
      sellingPrice: form.type === "Rent" ? 0 : Number(form.sellingPrice || 0),
      rentalPrice: form.type === "Sell" ? 0 : Number(form.rentalPrice || 0),
      quantity: Math.max(0, Number(form.quantity || 0)),
      minStock: Math.max(0, Number(form.minStock || 0)),
      customFields: form.customFields,
    };

    if (!(await askConfirm(editingProduct ? "Save changes to this product?" : "Add this product?"))) return;

    if (server.active) {
      try {
        await server.save(product, editingProduct);
        setToast("Product saved.");
      } catch (error) {
        setToast(error.message);
        return;
      }
    } else if (editingProduct) {
      setProducts((current) =>
        current.map((p) => (p.id === editingProduct.id ? product : p))
      );
      setToast("Product updated successfully.");
    } else {
      setProducts((current) => [product, ...current]);
      setToast("Product added successfully.");
    }

    setShowForm(false);
    setEditingProduct(null);
  };

  const deleteProduct = async () => {
    if (server.active) {
      try {
        await server.remove(deleteTarget);
        setToast("Product removed.");
      } catch (error) {
        setToast(error.message);
      }
      setDeleteTarget(null);
      return;
    }
    setProducts((current) =>
      current.filter((p) => p.id !== deleteTarget.id)
    );
    setDeleteTarget(null);
    setToast("Product deleted.");
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 text-slate-800 min-[601px]:gap-[22px]">
      {/* HEADING */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className={eyebrow}>INVENTORY MANAGEMENT</span>
          <h1 className="mt-1.5 text-[25px] font-bold text-slate-800">
            Products & Inventory
          </h1>
          <p className="mt-1.5 text-[13px] text-slate-500">
            Manage your products, stock levels, categories and pricing.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!isStaff && (<>
          <button
            className={btnSecondary}
            onClick={() => downloadCSV(filteredProducts)}
          >
            <ArrowDownToLine size={16} />
            Export CSV
          </button>
          <button className={btnPrimary} onClick={openAddForm}>
            <Plus size={17} />
            Add Product
          </button>
          </>)}
        </div>
      </div>

      {/* STATISTICS */}
      <section className="grid grid-cols-2 gap-2.5 min-[601px]:gap-4 min-[1101px]:grid-cols-4">
        <StatCard
          icon={Package}
          label="Total products"
          value={products.length}
          hint="Registered products"
        />
        <StatCard
          icon={Boxes}
          label="Total stock quantity"
          value={totalQuantity}
          hint="Units across products"
        />
        <StatCard
          icon={SlidersHorizontal}
          tone="warning"
          label="Low stock"
          value={lowStockCount}
          hint="Below minimum stock level"
        />
        <StatCard
          icon={Archive}
          tone="danger"
          label="Out of stock"
          value={outOfStockCount}
          hint="Currently unavailable"
        />
      </section>

      {/* PRODUCTS PANEL */}
      <section className="min-w-0 overflow-hidden rounded-[9px] border border-slate-200 bg-white">
        <div className="flex flex-col items-start justify-between gap-[15px] border-b border-slate-200 p-3 min-[601px]:px-[18px] min-[601px]:py-[15px] min-[851px]:flex-row min-[851px]:items-center">
          <div className="flex w-full items-center gap-[5px] overflow-x-auto [scrollbar-width:thin] min-[601px]:w-auto">
            {["All", "Sell", "Rent", "Low Stock", "Out of Stock"].map((item) => (
              <button
                key={item}
                className={`shrink-0 cursor-pointer rounded-md border-0 px-3 py-[9px] text-[11px] font-semibold transition duration-200 ${
                  filter === item
                    ? "bg-blue-600 text-white"
                    : "bg-transparent text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                }`}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex w-full items-center gap-2 min-[851px]:w-auto">
            <div className="flex h-[37px] w-full flex-1 items-center gap-2 rounded-[7px] border border-slate-200 bg-slate-50 px-[11px] text-slate-400 min-[851px]:w-[225px] min-[851px]:flex-none">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full min-w-0 border-0 bg-transparent text-[11px] text-slate-800 outline-0 placeholder:text-slate-400"
              />
            </div>

            <button
              className={`grid size-[37px] shrink-0 cursor-pointer place-items-center rounded-[7px] border ${
                showFilters
                  ? "border-blue-200 bg-blue-50 text-blue-600"
                  : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
              }`}
              onClick={() => setShowFilters(!showFilters)}
              title="Filters"
            >
              <Filter size={17} />
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="flex flex-col items-stretch gap-[13px] border-b border-slate-200 bg-slate-50 p-[13px] min-[601px]:flex-row min-[601px]:items-end min-[601px]:px-[18px] min-[601px]:py-3.5">
            <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-600">
              Category
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className={filterSelect}
              >
                <option value="All">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-600">
              Sort by
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className={filterSelect}
              >
                <option value="name">Product name</option>
                <option value="quantity">Stock quantity</option>
                <option value="price">Selling price</option>
              </select>
            </label>

            <button
              className="h-9 cursor-pointer border-0 bg-transparent px-[11px] text-[11px] font-semibold text-blue-600"
              onClick={() => {
                setCategoryFilter("All");
                setSortBy("name");
                setFilter("All");
                setSearch("");
              }}
            >
              Clear filters
            </button>
          </div>
        )}

        <div className="flex items-center justify-between px-[13px] pt-[18px] min-[601px]:px-[18px]">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Product list</h3>
            <p className="mt-[5px] text-[10px] text-slate-400">
              {filteredProducts.length} products found
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-500">
            <Layers3 size={15} /> Inventory
          </span>
        </div>

        <div className="mt-3.5 w-full overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse">
            <thead>
              <tr>
                {tableHeadings.map((heading) => (
                  <th key={heading} className={thClass}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => {
                const today = new Date().toLocaleDateString("en-CA");
                const onRent = rentedUnits(rentals, product.id, today, today, today);
                const available = Math.max(0, product.quantity - onRent);
                const stockStatus =
                  product.quantity === 0
                    ? "Out of stock"
                    : available === 0
                    ? "All on rent"
                    : product.quantity <= product.minStock
                    ? "Low stock"
                    : "In stock";

                const status = stockStyles[stockStatus] ?? stockStyles["Low stock"];

                return (
                  <tr key={product.id} className="hover:bg-[#fafcff]">
                    <td className={tdClass}>
                      <div className="flex items-center gap-2.5">
                        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                          <Package size={18} />
                        </div>
                        <div className="flex flex-col gap-1">
                          <strong className="max-w-[190px] truncate text-[11px] font-semibold text-slate-700">
                            {product.name}
                          </strong>
                          <small className="text-[10px] text-slate-400">
                            {product.code || product.id}
                          </small>
                        </div>
                      </div>
                    </td>

                    <td className={tdClass}>
                      <div className="flex flex-col gap-1">
                        <strong className="max-w-[190px] truncate text-[11px] font-semibold text-slate-700">
                          {product.category}
                        </strong>
                        <small className="text-[10px] text-slate-400">
                          {product.brand || "No brand"}
                        </small>
                      </div>
                    </td>

                    <td className={tdClass}>
                      <span
                        className={`inline-flex rounded-[5px] px-[9px] py-[5px] text-[10px] font-semibold ${
                          typeStyles[product.type.toLowerCase()] || ""
                        }`}
                      >
                        {product.type}
                      </span>
                    </td>

                    <td className={tdClass}>
                      {product.sellingPrice ? money(product.sellingPrice) : "—"}
                    </td>
                    <td className={tdClass}>
                      {product.rentalPrice ? `${money(product.rentalPrice)} / day` : "—"}
                    </td>

                    <td className={tdClass}>
                      <strong className="block text-xs text-slate-800">
                        {available} available
                      </strong>
                      {onRent > 0 && (
                        <span className="mt-[3px] block text-[10px] font-semibold text-blue-600">
                          {onRent} on rent of {product.quantity}
                        </span>
                      )}
                      <small className="mt-[3px] block text-[9px] text-slate-400">
                        Min. {product.minStock}
                      </small>
                    </td>

                    <td className={tdClass}>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${status.text}`}
                      >
                        <i className={`size-[7px] rounded-full ${status.dot}`} />
                        {stockStatus}
                      </span>
                    </td>

                    <td className={tdClass}>
                      <div className="flex items-center gap-[5px]">
                        {!isStaff && (<>
                        <button
                          className={`${rowAction} hover:bg-blue-50 hover:text-blue-600`}
                          title="Edit product"
                          onClick={() => openEditForm(product)}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          className={`${rowAction} hover:bg-red-50 hover:text-red-600`}
                          title="Delete product"
                          onClick={() => setDeleteTarget(product)}
                        >
                          <Trash2 size={15} />
                        </button>
                        </>)}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="8">
                    <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 text-slate-400">
                      <Package size={27} />
                      <strong className="text-[13px] text-slate-700">
                        No products found
                      </strong>
                      <span className="text-[11px]">
                        Try changing your search or filters.
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ADD / EDIT MODAL */}
      {showForm && (
        <div
          className="fixed inset-0 z-[1100] grid place-items-center bg-slate-900/55 p-2 backdrop-blur-[3px] min-[601px]:p-5"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowForm(false);
          }}
        >
          <form
            className={`flex max-h-[96vh] w-full max-w-[720px] flex-col overflow-hidden rounded-xl bg-white min-[601px]:max-h-[min(92vh,850px)] ${modalShadow}`}
            onSubmit={saveProduct}
          >
            <div className="flex items-start justify-between gap-[15px] border-b border-slate-200 px-[15px] pt-[21px] pb-[18px] min-[601px]:px-[23px]">
              <div>
                <span className={eyebrow}>PRODUCT MANAGEMENT</span>
                <h2 className="mt-1.5 mb-1 text-[19px] font-[750] text-slate-800">
                  {editingProduct ? "Edit product" : "Add new product"}
                </h2>
                <p className="text-[11px] text-slate-400">
                  Enter product details and inventory information.
                </p>
              </div>
              <button
                type="button"
                className="grid size-[33px] shrink-0 cursor-pointer place-items-center rounded-[7px] border-0 bg-slate-100 text-slate-500 hover:bg-red-50 hover:text-red-600"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="overflow-y-auto px-[15px] py-5 min-[601px]:px-[23px]">
              <SectionTitle icon={Package} first>Basic information</SectionTitle>

              <div className="grid grid-cols-1 gap-3.5 min-[601px]:grid-cols-2">
                <Field label="Product name" required full>
                  <input
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    placeholder="Enter product name"
                    required
                    className={fieldInput}
                  />
                </Field>

                <Field label="Product code / SKU">
                  <input
                    value={form.code}
                    onChange={(e) => updateField("code", e.target.value)}
                    placeholder="e.g. CAM-001"
                    className={fieldInput}
                  />
                </Field>

                <Field label="Product type" required>
                  <select
                    value={form.type}
                    onChange={(e) => updateField("type", e.target.value)}
                    className={fieldInput}
                  >
                    <option value="Both">Sell and Rent</option>
                    <option value="Sell">Sell only</option>
                    <option value="Rent">Rent only</option>
                  </select>
                </Field>

                <Field label="Category" required>
                  <input
                    list="product-categories"
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    placeholder="Select or type category"
                    required
                    className={fieldInput}
                  />
                  <datalist id="product-categories">
                    {categories.map((category) => <option key={category} value={category} />)}
                  </datalist>
                </Field>

                <Field label="Brand">
                  <input
                    list="product-brands"
                    value={form.brand}
                    onChange={(e) => updateField("brand", e.target.value)}
                    placeholder="Select or type brand"
                    className={fieldInput}
                  />
                  <datalist id="product-brands">
                    {brands.map((brand) => <option key={brand} value={brand} />)}
                  </datalist>
                </Field>
              </div>

              <SectionTitle icon={Tags}>Pricing information</SectionTitle>

              <div className="grid grid-cols-1 gap-3.5 min-[601px]:grid-cols-2">
                <Field label="Purchase price (₹)">
                  <input
                    type="number"
                    min="0"
                    value={form.purchasePrice}
                    onChange={(e) => updateField("purchasePrice", e.target.value)}
                    placeholder="0"
                    className={fieldInput}
                  />
                </Field>

                {(form.type === "Sell" || form.type === "Both") && (
                  <Field label="Selling price (₹)" required>
                    <input
                      type="number"
                      min="0"
                      value={form.sellingPrice}
                      onChange={(e) => updateField("sellingPrice", e.target.value)}
                      placeholder="0"
                      required
                      className={fieldInput}
                    />
                  </Field>
                )}

                {(form.type === "Rent" || form.type === "Both") && (
                  <Field label="Rental price per day (₹)" required>
                    <input
                      type="number"
                      min="0"
                      value={form.rentalPrice}
                      onChange={(e) => updateField("rentalPrice", e.target.value)}
                      placeholder="0"
                      required
                      className={fieldInput}
                    />
                  </Field>
                )}
              </div>

              <SectionTitle icon={Boxes}>Inventory information</SectionTitle>

              <div className="grid grid-cols-1 gap-3.5 min-[601px]:grid-cols-2">
                <Field label="Total quantity" required>
                  <input
                    type="number"
                    min="0"
                    value={form.quantity}
                    onChange={(e) => updateField("quantity", e.target.value)}
                    placeholder="Enter quantity"
                    required
                    className={fieldInput}
                  />
                </Field>

                <Field label="Minimum stock alert">
                  <input
                    type="number"
                    min="0"
                    value={form.minStock}
                    onChange={(e) => updateField("minStock", e.target.value)}
                    placeholder="2"
                    className={fieldInput}
                  />
                </Field>

                <Field label="Expiry date (optional)">
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => updateField("expiryDate", e.target.value)}
                    className={fieldInput}
                  />
                </Field>
              </div>

              <SectionTitle icon={SlidersHorizontal}>Custom product fields</SectionTitle>
              <p className="-mt-[7px] mb-3 text-[10px] leading-[1.6] text-slate-400">
                Add details that are relevant to this product, such as size, model, colour, material or warranty.
              </p>

              {form.customFields.length > 0 && (
                <div className="mb-[11px] flex flex-col gap-[7px]">
                  {form.customFields.map((field, index) => (
                    <div
                      className="flex items-center justify-between gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-[11px] py-[9px] text-[10px] text-slate-500"
                      key={`${field.key}-${index}`}
                    >
                      <span><strong className="text-slate-700">{field.key}</strong> : {field.value}</span>
                      <button
                        type="button"
                        className="grid cursor-pointer place-items-center border-0 bg-transparent text-red-600"
                        onClick={() => removeCustomField(index)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 min-[601px]:grid-cols-[1fr_1fr_auto]">
                <input
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  placeholder="Field name"
                  className={fieldInput}
                />
                <input
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  placeholder="Field value"
                  className={fieldInput}
                />
                <button
                  type="button"
                  className={`${btnSecondary} col-span-2 min-[601px]:col-span-1`}
                  onClick={addCustomField}
                >
                  <CirclePlus size={15} /> Add
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-[9px] border-t border-slate-200 bg-slate-50 px-[15px] py-[15px] min-[601px]:px-[23px]">
              <button type="button" className={btnSecondary} onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button type="submit" className={btnPrimary}>
                <Check size={16} /> {editingProduct ? "Save changes" : "Save product"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[1100] grid place-items-center bg-slate-900/55 p-2 backdrop-blur-[3px] min-[601px]:p-5"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className={`w-full max-w-[390px] rounded-xl bg-white p-5 text-center min-[601px]:p-[26px] ${modalShadow}`}>
            <div className="mx-auto mb-3.5 grid size-[47px] place-items-center rounded-xl bg-red-50 text-red-600">
              <Trash2 size={22} />
            </div>
            <h2 className="mb-2 text-lg font-[750] text-slate-800">Delete product?</h2>
            <p className="text-[11px] leading-[1.7] text-slate-500">
              Are you sure you want to delete{" "}
              <strong className="text-slate-700">{deleteTarget.name}</strong>? This action cannot be undone in this demo.
            </p>
            <div className="mt-[21px] flex justify-center gap-[9px]">
              <button className={btnSecondary} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button className={btnDanger} onClick={deleteProduct}>
                Delete product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div className="fixed right-3 bottom-3 z-[1200] flex max-w-[calc(100vw-32px)] items-center gap-[9px] rounded-lg bg-slate-800 px-[17px] py-[13px] text-xs text-white shadow-[0_8px_28px_rgba(15,23,42,0.16)] min-[601px]:right-6 min-[601px]:bottom-6">
          <Check size={16} /> {toast}
        </div>
      )}
    </div>
  );
}