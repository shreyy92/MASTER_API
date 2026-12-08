#!/usr/bin/env node
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const BACKEND_DIR = path.join(ROOT, "backend");

function log(prefix, msg) {
  console.log(`[${prefix}] ${msg}`);
}

function fail(msg) {
  console.error(`\n[MASTER_API dev] ERROR: ${msg}\n`);
  process.exit(1);
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, "utf8");
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function checkPortInUse(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (inUse) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(inUse);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

async function waitForDatabase(dbUrl, maxWaitMs = 15000) {
  let host = "127.0.0.1";
  let port = 5432;
  try {
    const parsed = new URL(dbUrl);
    if (parsed.hostname) host = parsed.hostname === "localhost" ? "127.0.0.1" : parsed.hostname;
    if (parsed.port) port = Number.parseInt(parsed.port, 10) || 5432;
  } catch {
    // Keep defaults
  }

  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const reachable = await checkPortInUse(host, port, 700);
    if (reachable) {
      return { host, port };
    }
    await new Promise((r) => setTimeout(r, 800));
  }
  fail(
    `PostgreSQL is not reachable at ${host}:${port}.\n` +
      `Start local PostgreSQL first with:\n  npm run db:up\n` +
      `Then apply migrations if needed:\n  npm --prefix backend run prisma:migrate:deploy && npm --prefix backend run prisma:seed`
  );
}

async function waitForBackendHealth(port, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  const url = `http://127.0.0.1:${port}/api/v1/health/live`;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // Backend still booting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function spawnNpm(args, name, cwd = ROOT) {
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  const child = spawn(npmCmd, args, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });

  child.stdout?.on("data", (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) log(name, line);
    }
  });
  child.stderr?.on("data", (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) console.error(`[${name}] ${line}`);
    }
  });
  return child;
}

async function main() {
  // 1. Check dependencies and generated Prisma Client
  if (!fs.existsSync(path.join(ROOT, "node_modules"))) {
    fail('Frontend dependencies missing. Run "npm install" first.');
  }
  if (!fs.existsSync(path.join(BACKEND_DIR, "node_modules"))) {
    fail('Backend dependencies missing. Run "npm --prefix backend install" first.');
  }
  if (!fs.existsSync(path.join(BACKEND_DIR, "node_modules", ".prisma"))) {
    fail('Prisma Client is not generated. Run "npm --prefix backend run prisma:generate" first.');
  }

  // 2. Check environment files
  const rootEnvPath = path.join(ROOT, ".env");
  const backendEnvPath = path.join(BACKEND_DIR, ".env");
  if (!fs.existsSync(rootEnvPath)) {
    fail(
      'Missing root ".env". Copy ".env.example" to ".env" and verify NEXT_PUBLIC_API_BASE_URL.'
    );
  }
  if (!fs.existsSync(backendEnvPath)) {
    fail(
      'Missing "backend/.env". Copy "backend/.env.example" to "backend/.env" and set strong secrets.'
    );
  }

  const backendEnv = parseEnvFile(backendEnvPath);
  const backendPort = Number.parseInt(backendEnv.PORT || "4000", 10) || 4000;
  const frontendPort = 3000;

  if (!backendEnv.DATABASE_URL) {
    fail('Missing DATABASE_URL in "backend/.env".');
  }

  // 3. Guard against duplicate already-listening servers
  if (await checkPortInUse("127.0.0.1", backendPort)) {
    fail(
      `Port ${backendPort} is already in use by another process. Stop the existing backend before running "npm run dev" to avoid duplicate listeners.`
    );
  }
  if (await checkPortInUse("127.0.0.1", frontendPort)) {
    fail(
      `Port ${frontendPort} is already in use by another process (e.g. an older Next.js dev server). Stop it before running "npm run dev".`
    );
  }

  // 4. Verify PostgreSQL readiness without touching or resetting any data
  const dbLoc = await waitForDatabase(backendEnv.DATABASE_URL);
  log("dev", `PostgreSQL reachable at ${dbLoc.host}:${dbLoc.port}`);

  // 5. Start backend first and wait until live probe succeeds
  log("dev", `Starting backend on port ${backendPort}...`);
  const backendProc = spawnNpm(["run", "dev"], "backend", BACKEND_DIR);
  const frontendProcRef = { current: null };
  let shuttingDown = false;

  const terminateAll = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log("dev", "Stopping backend and frontend processes...");
    try {
      frontendProcRef.current?.kill("SIGTERM");
    } catch {
      // ignore
    }
    try {
      backendProc.kill("SIGTERM");
    } catch {
      // ignore
    }
    setTimeout(() => process.exit(code), 400).unref();
  };

  process.on("SIGINT", () => terminateAll(0));
  process.on("SIGTERM", () => terminateAll(0));

  backendProc.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[dev] Backend exited unexpectedly with code ${code ?? 1}`);
      terminateAll(code ?? 1);
    }
  });

  const healthy = await waitForBackendHealth(backendPort, 25000);
  if (!healthy) {
    console.error(`[dev] Backend failed to answer health check on port ${backendPort}`);
    terminateAll(1);
    return;
  }

  log("dev", `Backend live! Starting Next.js frontend on port ${frontendPort}...`);
  const frontendProc = spawnNpm(["run", "dev:frontend"], "frontend", ROOT);
  frontendProcRef.current = frontendProc;

  frontendProc.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[dev] Frontend exited with code ${code ?? 0}`);
      terminateAll(code ?? 0);
    }
  });
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err));
});
