import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const touched = [];

// 1) server/routers.ts - let every local account log in; admin rights are checked per admin action.
{
  const p = "server/routers.ts";
  let s = readFileSync(p, "utf8");
  if (!s.includes('result.user.role !== "admin"')) throw new Error("routers.ts: admin gate not found");
  const re = /\n[ \t]*\/\/[^\n]*\n[ \t]*if \(result\.user\.role !== "admin"\) \{\n[ \t]*throw new TRPCError\(\{ code: "FORBIDDEN",[^\n]*\n[ \t]*\}[ \t]*\n/;
  if (!re.test(s)) throw new Error("routers.ts: admin gate block not matched");
  s = s.replace(re, "\n        // Local accounts may log in; admin rights are verified on every admin action\n");
  if (s.includes('result.user.role !== "admin"')) throw new Error("routers.ts: gate still present");
  writeFileSync(p, s);
  touched.push(p);
}

// 2) server/_core/index.ts - no-store for tRPC responses, X-Frame-Options only in production.
{
  const p = "server/_core/index.ts";
  let s = readFileSync(p, "utf8");
  const fg = '    frameguard: { action: "deny" },';
  if (!s.includes(fg)) throw new Error("index.ts: frameguard line not found");
  s = s.replace(fg, '    frameguard:\n      process.env.NODE_ENV === "production" ? { action: "deny" } : false,');
  const anchor = '  // tRPC API with rate limiting\n  app.use("/api/trpc", apiRateLimiter);';
  if (!s.includes(anchor)) throw new Error("index.ts: tRPC anchor not found");
  const insert = '  // Session-bearing API responses must never be cached by the browser or a proxy\n  app.use("/api/trpc", (_req, res, next) => {\n    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");\n    next();\n  });\n';
  s = s.replace(anchor, insert + anchor);
  if (!s.includes('no-store, no-cache, must-revalidate, private')) throw new Error("index.ts: no-store missing");
  writeFileSync(p, s);
  touched.push(p);
}

for (const p of touched) {
  console.log(p, execFileSync("git", ["hash-object", p]).toString().trim());
}
console.log("OK");
