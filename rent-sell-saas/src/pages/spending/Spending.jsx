import TabbedPage from "../../components/ui/TabbedPage";
import Purchases from "../purchases/Purchases";
import Expenses from "../expenses/Expenses";

const tabs = [
  { id: "purchases", label: "Purchases", content: <Purchases /> },
  { id: "expenses", label: "Expenses", content: <Expenses /> },
];

export default function Spending() {
  return <TabbedPage tabs={tabs} hideTabs />;
}