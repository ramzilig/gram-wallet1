import { db, addr, one } from "../server/core.mjs";
const a = addr(process.argv.at(-1));
const u = await one(
  "update users set admin=true where address=$1 returning address",
  [a],
);
console.log(u ? "Admin " + u.address : "Account not found");
if (!u) process.exitCode = 1;
await db.end();
