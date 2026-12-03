// Runs commands from the repository root for the scripts in scripts/.
// Uses only Node built-ins so it can run before `npm ci`.

import { spawnSync } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

// `capture` returns stdout instead of printing it. `timeout` is in ms.
// A command that times out has `error.code` set to "ETIMEDOUT".
export function run(
  command,
  args,
  { quiet = false, capture = false, timeout } = {},
) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: quiet
      ? "ignore"
      : capture
        ? ["inherit", "pipe", "inherit"]
        : "inherit",
    shell: process.platform === "win32" && command === "npm",
    timeout,
  });
  return result.error ? { status: null, error: result.error } : result;
}

export function npm(args) {
  // Under `npm run`, npm_execpath points at npm's own CLI script.
  return process.env.npm_execpath
    ? run(process.execPath, [process.env.npm_execpath, ...args])
    : run("npm", args);
}

// Where git is installed on CI runners and on developer machines. Resolving
// git from fixed installation paths (or an explicit absolute GIT_PATH) stops
// a writable folder early in PATH from running another program in its place.
const POSIX_GIT_PATHS = [
  "/usr/bin/git",
  "/opt/homebrew/bin/git",
  "/usr/local/bin/git",
  "/opt/local/bin/git",
  "/run/current-system/sw/bin/git",
];

function envValue(env, name, platform) {
  if (!env) return undefined;
  if (Object.hasOwn(env, name)) return env[name];
  if (platform !== "win32") return undefined;
  const target = name.toLowerCase();
  const match = Object.keys(env).find((key) => key.toLowerCase() === target);
  return match ? env[match] : undefined;
}

function isFullyQualifiedPath(candidate, platform) {
  if (platform === "win32") {
    // Require a drive letter (C:\...) or UNC root (\\server\share\...), not
    // drive-relative paths such as \Git\cmd\git.exe or C:git.exe.
    return (
      /^[A-Za-z]:[\\/]/.test(candidate) ||
      /^\\\\[^\\/]+[\\/][^\\/]+/.test(candidate)
    );
  }
  return path.posix.isAbsolute(candidate);
}

function windowsGitPaths(env) {
  const candidates = [];
  const add = (base, ...segments) => {
    if (typeof base !== "string") return;
    const trimmed = base.trim();
    if (!trimmed || !isFullyQualifiedPath(trimmed, "win32")) return;
    const full = path.win32.join(trimmed, ...segments);
    if (
      !candidates.some(
        (existing) => existing.toLowerCase() === full.toLowerCase(),
      )
    ) {
      candidates.push(full);
    }
  };

  add(envValue(env, "ProgramFiles", "win32"), "Git", "cmd", "git.exe");
  add(envValue(env, "ProgramFiles(x86)", "win32"), "Git", "cmd", "git.exe");
  add(String.raw`C:\Program Files`, "Git", "cmd", "git.exe");
  add(String.raw`C:\Program Files (x86)`, "Git", "cmd", "git.exe");
  add(
    envValue(env, "LocalAppData", "win32"),
    "Programs",
    "Git",
    "cmd",
    "git.exe",
  );
  return candidates;
}

function checkExecutableFile(filePath, platform) {
  let stats;
  try {
    stats = statSync(filePath);
  } catch (error) {
    return error?.code === "ENOENT" || error?.code === "ENOTDIR"
      ? "does not exist"
      : `cannot be accessed (${error?.code ?? "unknown error"})`;
  }
  if (!stats.isFile()) {
    return "is not a file";
  }
  if (platform !== "win32") {
    try {
      accessSync(filePath, constants.X_OK);
    } catch {
      return "is not executable";
    }
  }
  return null;
}

export function gitPath({
  env = process.env,
  platform = process.platform,
  checkExecutable = checkExecutableFile,
} = {}) {
  const rawOverride = envValue(env, "GIT_PATH", platform);
  const configured = typeof rawOverride === "string" ? rawOverride.trim() : "";
  if (configured) {
    if (!isFullyQualifiedPath(configured, platform)) {
      throw new Error(
        `GIT_PATH must be an absolute path to the git executable, got "${configured}".`,
      );
    }
    const problem = checkExecutable(configured, platform);
    if (problem) {
      throw new Error(`GIT_PATH "${configured}" ${problem}.`);
    }
    return configured;
  }

  const candidates =
    platform === "win32" ? windowsGitPaths(env) : POSIX_GIT_PATHS;
  const found = candidates.find(
    (candidate) => checkExecutable(candidate, platform) === null,
  );
  if (!found) {
    throw new Error(
      `git was not found in ${candidates.join(", ")}. Set GIT_PATH to the absolute path of your git executable.`,
    );
  }
  return found;
}
