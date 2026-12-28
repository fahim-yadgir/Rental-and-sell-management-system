// The backend branch this browser is working in, shared by Products, Sales and Rentals
import { api, onDataChange } from "../api/client";

export const BRANCH_KEY = "rentsell:serverBranch";

export async function loadBranches() {
  const branches = await api("/branches");
  const saved = localStorage.getItem(BRANCH_KEY);
  const current = branches.find((b) => b.id === saved) ?? branches.find((b) => b.name === "Main branch") ?? branches[0];
  return { branches, branchId: current.id };
}

// Lists read in the last minute are reused, so moving between pages does not
// read the database again. Any change made from this browser clears them.
const KEEP_MS = 60_000;
const lists = new Map();
onDataChange(() => lists.clear());

export async function fetchAll(path) {
  let saved = lists.get(path);
  if (!saved || Date.now() - saved.time > KEEP_MS) {
    saved = { time: Date.now(), rows: readPages(path) };
    lists.set(path, saved);
    // A failed read is not kept
    saved.rows.catch(() => lists.delete(path));
  }
  return [...(await saved.rows)];
}

// Reads every page of a list
async function readPages(path) {
  const rows = [];
  for (let offset = 0; ; offset += 50) {
    const page = await api(`${path}${path.includes("?") ? "&" : "?"}limit=50&offset=${offset}`);
    rows.push(...page);
    if (page.length < 50) return rows;
  }
}