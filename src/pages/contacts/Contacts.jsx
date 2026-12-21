import { useAuth } from "../../context/AuthContext";
import TabbedPage from "../../components/ui/TabbedPage";
import Customers from "../customers/Customers";
import Suppliers from "../suppliers/Suppliers";

export default function Contacts() {
  const { isStaff } = useAuth();
  const tabs = [
    { id: "customers", label: "Customers", content: <Customers /> },
    ...(!isStaff ? [{ id: "suppliers", label: "Suppliers", content: <Suppliers /> }] : []),
  ];
  return <TabbedPage tabs={tabs} />;
}
