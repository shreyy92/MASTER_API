#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import process from "node:process";

const steps = [
  { name: "backend:prisma:generate", cmd: ["npm", ["--prefix", "backend", "run", "prisma:generate"]] },
  { name: "backend:build", cmd: ["npm", ["--prefix", "backend", "run", "build"]] },
  { name: "frontend:build", cmd: ["npx", ["next", "build"]] },
];

for (const step of steps) {
  console.log(`\n==> Running ${step.name}`);
  const result = spawnSync(step.cmd[0], step.cmd[1], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
