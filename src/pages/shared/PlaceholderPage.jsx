import { ArrowLeft, Construction } from "lucide-react";
import { Link } from "react-router-dom";

export default function PlaceholderPage({ title, description }) {
  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">BUSINESS WORKSPACE</span><h1>{title}</h1><p>{description}</p></div></div>
    <section className="panel module-placeholder">
      <div className="placeholder-icon"><Construction size={25}/></div>
      <h2>{title} module</h2>
      <p>This page is part of the application structure. Its working forms, tables and business logic will be implemented in the next development batches.</p>
      <Link to="/dashboard" className="secondary-button"><ArrowLeft size={16}/> Back to dashboard</Link>
    </section>
  </div>;
}