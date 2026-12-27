// The backend branch this browser is working in, shared by Products, Sales and Rentals
import { api } from "../api/client";

export const BRANCH_KEY = "rentsell:serverBranch";

export async function loadBranches() {
  const branches = await api("/branches");
  const saved = localStorage.getItem(BRANCH_KEY);
  const current = branches.find((b) => b.id === saved) ?? branches.find((b) => b.name === "Main branch") ?? branches[0];
  return { branches, branchId: current.id };
}

// Reads every page of a list
export async function fetchAll(path) {
  const rows = [];
  for (let offset = 0; ; offset += 50) {
    const page = await api(`${path}${path.includes("?") ? "&" : "?"}limit=50&offset=${offset}`);
    rows.push(...page);
    if (page.length < 50) return rows;
  }
}
