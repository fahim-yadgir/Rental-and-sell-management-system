import { useState } from "react";
import "./loginScene.css";

// Sample bills, the kind a shop using this app would print
const BILLS = [
  { shop: "Sharma Tent House", no: "R-000214", lines: [["Tent 10 × 10, 2 days", "2,400"], ["Plastic chair × 40", "800"], ["Refundable deposit", "1,000"]], total: "4,200", stamp: "Booked" },
  { shop: "Camera Point", no: "S-000583", lines: [["Tripod", "1,450"], ["Memory card 64 GB × 2", "1,100"], ["Camera bag", "900"]], total: "3,450", stamp: "Paid" },
  { shop: "Royal Furniture", no: "R-000097", lines: [["Sofa set, 3 days", "3,600"], ["Dining table", "1,500"], ["Delivery", "400"]], total: "5,500", stamp: "Returned" },
];

export default function LoginScene() {
  const [index, setIndex] = useState(0);
  const bill = BILLS[index];

  return (
    <div className="scene">
      <h2>Sell it or rent it out.<br />One counter for both.</h2>
      <p>Stock, bills, returns and pending money, in one place.</p>

      <div className="scene-counter">
        <div className="scene-tag" aria-hidden="true">Due back<br /><b>Friday</b></div>
        <div className="scene-slot" />
        <div className="scene-feed">
          <button type="button" key={index} className="scene-bill" onClick={() => setIndex((index + 1) % BILLS.length)} aria-label="Show another sample bill">
            <strong>{bill.shop}</strong>
            <small>Sample bill {bill.no}</small>
            {bill.lines.map(([name, amount], i) => (
              <span key={name} className="scene-line" style={{ animationDelay: `${0.9 + i * 0.25}s` }}><em>{name}</em><i>₹{amount}</i></span>
            ))}
            <span className="scene-line scene-total" style={{ animationDelay: "1.7s" }}><em>Total</em><i>₹{bill.total}</i></span>
            <span className="scene-stamp">{bill.stamp}</span>
          </button>
        </div>
      </div>
      <p className="scene-hint">Tap the bill to print another</p>
    </div>
  );
}