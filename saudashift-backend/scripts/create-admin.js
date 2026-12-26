// Writes admin.sql for the first Super Admin. Delete the file after running it.
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { hashPassword } from "../src/utils/crypto.js";

const pepper = process.env.AUTH_PEPPER ?? readFileSync(".dev.vars", "utf8").match(/^AUTH_PEPPER=(.+)$/m)?.[1].trim();
if (!pepper || pepper.length < 32) throw new Error("Set AUTH_PEPPER (32+ characters) first.");

const ask = createInterface({ input: process.stdin, output: process.stdout });
const email = (await ask.question("Admin email: ")).trim().toLowerCase();
const password = await ask.question("Password (10+ characters, it will be visible): ");
ask.close();
if (!/^[^\s@']+@[^\s@']+$/.test(email) || password.length < 10) throw new Error("Invalid email or password.");

const now = Date.now();
writeFileSync("admin.sql", `INSERT INTO users (id,email,name,phone,password_hash,role,status,created_at,updated_at)
VALUES ('${crypto.randomUUID()}','${email}','Super Admin','','${await hashPassword(password, pepper)}','super_admin','active',${now},${now});
`);
console.log("Created admin.sql");
