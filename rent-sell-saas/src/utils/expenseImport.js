// Reads the CSV exported by the Expenses page, or a JSON list of expenses

function parseCsv(text) {
  const rows = [];
  let row = [], value = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(value); value = ""; }
    else if (char === "\n") { row.push(value.replace(/\r$/, "")); rows.push(row); row = []; value = ""; }
    else value += char;
  }
  if (value || row.length) rows.push([...row, value.replace(/\r$/, "")]);

  const [headers = [], ...lines] = rows;
  return lines
    .filter((line) => line.some((cell) => cell.trim()))
    .map((line) => Object.fromEntries(headers.map((header, i) => [header.trim().toLowerCase(), line[i] ?? ""])));
}

// Accepts YYYY-MM-DD, and DD-MM-YYYY or DD/MM/YYYY as spreadsheets often save it
function toDate(value) {
  const text = String(value ?? "").trim();
  const indian = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  const iso = indian ? `${indian[3]}-${indian[2].padStart(2, "0")}-${indian[1].padStart(2, "0")}` : text.slice(0, 10);
  const time = Date.parse(`${iso}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === iso ? iso : null;
}

export function parseExpenseFile(text, products = []) {
  const clean = text.replace(/^\uFEFF/, "").trim();
  let records;
  if (/^[[{]/.test(clean)) {
    let data;
    try {
      data = JSON.parse(clean);
    } catch {
      throw new Error("This JSON file cannot be read.");
    }
    records = Array.isArray(data) ? data : data.expenses;
    if (!Array.isArray(records)) throw new Error("The JSON file must contain a list of expenses.");
  } else {
    records = parseCsv(clean);
  }

  const rows = [], errors = [];
  records.forEach((record, index) => {
    const pick = (...names) => String(names.map((n) => record?.[n]).find((v) => v !== undefined && v !== null) ?? "").trim();
    const title = pick("title");
    const amount = Number(pick("amount").replace(/[₹,\s]/g, ""));
    const date = toDate(pick("date"));
    const wanted = pick("product");
    const oldProduct = pick("productId", "product id");
    const product = products.find((p) => p.id === oldProduct || (wanted && p.name.toLowerCase() === wanted.toLowerCase()));
    const category = pick("category") || "Other";
    const row = {
      oldId: pick("id", "expense id"), title, amount, date, category,
      method: pick("method", "payment method") || "Cash",
      reference: pick("reference"), notes: pick("notes"), productId: product?.id ?? "",
    };
    const problem = !title ? "no title"
      : !(amount > 0) ? "no valid amount"
      : !date ? "no valid date"
      : title.length > 150 || row.reference.length > 100 || row.notes.length > 2000 || row.method.length > 40 ? "text is too long"
      : category.length < 2 || category.length > 60 ? "bad category"
      : null;
    if (problem) errors.push(`row ${index + 1}: ${problem}`);
    else rows.push(row);
  });
  return { rows, errors };
}