#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import process from "node:process";

const steps = [
  { name: "backend:test", cmd: ["npm", ["--prefix", "backend", "test"]] },
  { name: "backend:typecheck", cmd: ["npm", ["--prefix", "backend", "run", "typecheck"]] },
  {
    name: "frontend:test",
    cmd: [
      "node",
      ["--import", "./backend/node_modules/tsx/dist/loader.mjs", "--test", "tests/apiClient.test.mjs"],
    ],
  },
  { name: "frontend:typecheck", cmd: ["npm", ["run", "typecheck"]] },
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
