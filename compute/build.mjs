import { cp, mkdir, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/sql", { recursive: true });
execFileSync("bun", ["build", "server.ts", "--target=bun", "--outfile=dist/server.mjs"], { stdio: "inherit" });
for (const folder of ["public", "storefront"]) {
  await cp(`../${folder}`, `dist/${folder}`, { recursive: true });
}
for (const file of ["schema.sql", "business-schema.sql", "staff-sessions-schema.sql", "staff-recovery-schema.sql"]) {
  await cp(`../${file}`, `dist/sql/${file}`);
}
