import express from "express";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

const CONTROL_PORT = Number.parseInt(process.env.CONTROL_PORT || "3460", 10);
const API_HEALTH_URL = "http://127.0.0.1:3456/api/health";

let apiProcess = null;
let tunnelProcess = null;
let tunnelUrl = "";

const apiLogs = [];
const tunnelLogs = [];

function pushLog(store, value) {
  store.push(`[${new Date().toISOString()}] ${value}`);
  if (store.length > 120) {
    store.shift();
  }
}

async function apiIsHealthy() {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const response = await fetch(API_HEALTH_URL, { signal: controller.signal });
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
}

function wireApiProcess(child) {
  child.stdout.on("data", (chunk) => {
    pushLog(apiLogs, chunk.toString().trim());
  });

  child.stderr.on("data", (chunk) => {
    pushLog(apiLogs, `ERR ${chunk.toString().trim()}`);
  });

  child.on("exit", (code) => {
    pushLog(apiLogs, `API process ended with code ${code ?? "null"}`);
    apiProcess = null;
  });
}

function wireTunnelProcess(child) {
  function parseTunnelText(prefix, chunk) {
    const text = chunk.toString();
    pushLog(tunnelLogs, `${prefix}${text.trim()}`);

    const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match) {
      tunnelUrl = `${match[0]}/api`;
    }
  }

  child.stdout.on("data", (chunk) => parseTunnelText("", chunk));
  child.stderr.on("data", (chunk) => parseTunnelText("ERR ", chunk));

  child.on("exit", (code) => {
    pushLog(tunnelLogs, `Tunnel process ended with code ${code ?? "null"}`);
    tunnelProcess = null;
    tunnelUrl = "";
  });
}

function startApiProcess() {
  if (apiProcess) {
    return;
  }

  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const child = spawn(npmCommand, ["run", "api"], {
    cwd: path.resolve(__dirname, ".."),
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  apiProcess = child;
  pushLog(apiLogs, `Started API process with pid ${child.pid}`);
  wireApiProcess(child);
}

function startTunnelProcess() {
  if (tunnelProcess) {
    return;
  }

  const child = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      "./cloudflare-quick-tunnel.ps1",
    ],
    {
      cwd: path.resolve(__dirname, ".."),
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );

  tunnelProcess = child;
  tunnelUrl = "";
  pushLog(tunnelLogs, `Started tunnel process with pid ${child.pid}`);
  wireTunnelProcess(child);
}

async function waitUntil(checkFn, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await checkFn()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

function stopProcess(processRef, signal = "SIGTERM") {
  if (!processRef) {
    return;
  }

  try {
    processRef.kill(signal);
  } catch {
    // ignore kill errors for already-closed processes
  }
}

function resolveLanIp() {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) {
      continue;
    }

    for (const entry of entries) {
      if (entry.family === "IPv4" && !entry.internal) {
        return entry.address;
      }
    }
  }

  return "127.0.0.1";
}

function buildLanApiUrl() {
  return `http://${resolveLanIp()}:3456/api`;
}

app.use(express.json());

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "control-panel.html"));
});

app.get("/api/control/status", async (_req, res) => {
  const apiHealthy = await apiIsHealthy();

  res.json({
    ok: true,
    apiHealthy,
    lanApiUrl: buildLanApiUrl(),
    apiPid: apiProcess?.pid ?? null,
    tunnelPid: tunnelProcess?.pid ?? null,
    tunnelUrl,
    apiLogs: apiLogs.slice(-12),
    tunnelLogs: tunnelLogs.slice(-12),
  });
});

app.post("/api/control/start", async (_req, res) => {
  const apiWasHealthy = await apiIsHealthy();

  if (!apiWasHealthy) {
    startApiProcess();
  } else {
    pushLog(apiLogs, "API already healthy on port 3456");
  }

  const apiReady = await waitUntil(apiIsHealthy, 20000);
  if (!apiReady) {
    return res.status(500).json({
      ok: false,
      message: "API did not become healthy. Check logs.",
      apiLogs: apiLogs.slice(-20),
    });
  }

  if (!tunnelProcess) {
    startTunnelProcess();
  }

  await waitUntil(async () => tunnelUrl.length > 0, 30000);

  return res.json({
    ok: true,
    message: "API and tunnel are running.",
    apiUrl: "http://127.0.0.1:3456/api",
    lanApiUrl: buildLanApiUrl(),
    tunnelUrl,
    apiPid: apiProcess?.pid ?? null,
    tunnelPid: tunnelProcess?.pid ?? null,
  });
});

app.post("/api/control/stop", (_req, res) => {
  stopProcess(tunnelProcess);
  stopProcess(apiProcess);
  tunnelProcess = null;
  apiProcess = null;
  tunnelUrl = "";

  pushLog(apiLogs, "Requested API stop");
  pushLog(tunnelLogs, "Requested tunnel stop");

  res.json({ ok: true, message: "Stop signal sent." });
});

app.listen(CONTROL_PORT, () => {
  console.log(`Control panel running on http://127.0.0.1:${CONTROL_PORT}`);
});
