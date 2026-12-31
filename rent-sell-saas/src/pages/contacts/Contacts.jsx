import TabbedPage from "../../components/ui/TabbedPage";
import Customers from "../customers/Customers";
import Suppliers from "../suppliers/Suppliers";

const tabs = [
  { id: "customers", label: "Customers", content: <Customers /> },
  { id: "suppliers", label: "Suppliers", content: <Suppliers /> },
];

export default function Contacts() {
  return <TabbedPage tabs={tabs} hideTabs />;
}