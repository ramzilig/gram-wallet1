import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const pkgs = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
let result = "Gram Demo — third-party software notices\n";
for (const [dir, info] of Object.entries(pkgs)) {
  if (!dir || info.dev || !existsSync(dir)) continue;
  const name = dir.split("node_modules/").pop();
  const license = readdirSync(dir).find((s) =>
    /^(license|licence|copying)(\.md|\.txt)?$/i.test(s),
  );
  result +=
    "\n\n" +
    name +
    " " +
    info.version +
    " — " +
    (info.license || "see upstream") +
    "\n";
  result += license
    ? readFileSync(dir + "/" + license, "utf8")
    : "https://www.npmjs.com/package/" + name;
}
writeFileSync("licenses/Dependencies.txt", result);
