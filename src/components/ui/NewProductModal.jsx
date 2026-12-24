import { useState } from "react";
import Modal from "./Modal";
import FormGroup from "./FormGroup";
import { btnPrimary, formInput } from "./classes";

// Short product form used while entering a purchase. Stock starts at 0;
// saving the purchase adds the quantity and the cost.
export default function NewProductModal({ onSave, onClose }) {
  const [form, setForm] = useState({ name: "", type: "Both", sellingPrice: "", rentalPrice: "" });
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      id: `PRD-${Date.now().toString().slice(-6)}`,
      name: form.name.trim(),
      code: "",
      category: "",
      brand: "",
      type: form.type,
      purchasePrice: 0,
      sellingPrice: form.type === "Rent" ? 0 : Number(form.sellingPrice),
      rentalPrice: form.type === "Sell" ? 0 : Number(form.rentalPrice),
      quantity: 0,
      minStock: 2,
      customFields: [],
    });
  };

  const price = (label, field) => (
    <FormGroup label={label}>
      <input required type="number" min="0.01" step="0.01" value={form[field]} onChange={set(field)} className={formInput} />
    </FormGroup>
  );

  return (
    <Modal title="Add new product" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <FormGroup label="Product name *">
          <input required value={form.name} onChange={set("name")} className={formInput} />
        </FormGroup>
        <FormGroup label="Type *">
          <select value={form.type} onChange={set("type")} className={formInput}>
            <option>Both</option>
            <option>Sell</option>
            <option>Rent</option>
          </select>
        </FormGroup>
        {form.type !== "Rent" && price("Selling price (₹) *", "sellingPrice")}
        {form.type !== "Sell" && price("Rental price per day (₹) *", "rentalPrice")}
        <button type="submit" className={btnPrimary}>Add product</button>
      </form>
    </Modal>
  );
}