import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gitPath } from "../../../scripts/lib/run.mjs";

const coverageReportScript = fileURLToPath(
  new URL("../../../scripts/coverage/coverage-report.mjs", import.meta.url),
);

function makeTempDir(t, prefix = "git-path-") {
  const dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), prefix)));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Creating a symlink on Windows needs administrator rights or developer mode.
const canSymlink = process.platform !== "win32";

function makeFakeExecutable(dir, name = "git", mode = 0o755) {
  const file = path.join(dir, name);
  writeFileSync(file, "#!/bin/sh\nexit 0\n");
  chmodSync(file, mode);
  return file;
}

test("uses GIT_PATH when set to an absolute executable file", (t) => {
  const dir = makeTempDir(t);
  const customGit = makeFakeExecutable(dir);

  assert.equal(gitPath({ env: { GIT_PATH: `  ${customGit}  ` } }), customGit);
});

test("follows a symlink configured in GIT_PATH", { skip: !canSymlink }, (t) => {
  const dir = makeTempDir(t);
  const target = makeFakeExecutable(dir, "real-git");
  const link = path.join(dir, "git-link");
  symlinkSync(target, link);

  assert.equal(gitPath({ env: { GIT_PATH: link } }), link);
});

test("rejects relative or bare GIT_PATH values", () => {
  for (const invalid of ["git", "./git", "../bin/git"]) {
    assert.throws(
      () => gitPath({ env: { GIT_PATH: invalid }, platform: "linux" }),
      /GIT_PATH must be an absolute path/,
    );
  }
});

test("rejects a non-existent GIT_PATH instead of falling back", (t) => {
  const dir = makeTempDir(t);
  const missing = path.join(dir, "missing-git");

  assert.throws(
    () => gitPath({ env: { GIT_PATH: missing } }),
    /does not exist/,
  );
});

test("rejects a broken symlink in GIT_PATH", { skip: !canSymlink }, (t) => {
  const dir = makeTempDir(t);
  const broken = path.join(dir, "broken-git");
  symlinkSync(path.join(dir, "does-not-exist"), broken);

  assert.throws(() => gitPath({ env: { GIT_PATH: broken } }), /does not exist/);
});

test("rejects a directory configured in GIT_PATH", (t) => {
  const dir = makeTempDir(t);

  assert.throws(() => gitPath({ env: { GIT_PATH: dir } }), /is not a file/);
});

test(
  "rejects a non-executable file in GIT_PATH on POSIX",
  { skip: process.platform === "win32" },
  (t) => {
    const dir = makeTempDir(t);
    const notExec = makeFakeExecutable(dir, "git", 0o644);

    assert.throws(
      () => gitPath({ env: { GIT_PATH: notExec }, platform: "linux" }),
      /is not executable/,
    );
  },
);

test("treats empty or whitespace-only GIT_PATH as unset", () => {
  for (const blank of ["", "   "]) {
    const resolved = gitPath({
      env: { GIT_PATH: blank },
      platform: "darwin",
      checkExecutable: (candidate) =>
        candidate === "/opt/homebrew/bin/git" ? null : "does not exist",
    });
    assert.equal(resolved, "/opt/homebrew/bin/git");
  }
});

test("checks POSIX standard paths in priority order without Windows paths", () => {
  const checked = [];
  const resolved = gitPath({
    env: {},
    platform: "linux",
    checkExecutable: (candidate) => {
      checked.push(candidate);
      return candidate === "/run/current-system/sw/bin/git"
        ? null
        : "does not exist";
    },
  });

  assert.equal(resolved, "/run/current-system/sw/bin/git");
  assert.deepEqual(checked, [
    "/usr/bin/git",
    "/opt/homebrew/bin/git",
    "/usr/local/bin/git",
    "/opt/local/bin/git",
    "/run/current-system/sw/bin/git",
  ]);
});

test("accepts Windows drive, forward-slash, and UNC GIT_PATH overrides", () => {
  const valid = [
    String.raw`D:\Tools\Git\cmd\git.exe`,
    "D:/Tools/Git/cmd/git.exe",
    String.raw`\\fileserver\tools\git.exe`,
  ];

  for (const candidate of valid) {
    assert.equal(
      gitPath({
        env: { git_path: candidate },
        platform: "win32",
        checkExecutable: (file) =>
          file === candidate ? null : "does not exist",
      }),
      candidate,
    );
  }
});

test("rejects bare, relative, and drive-relative GIT_PATH values on Windows", () => {
  const invalid = [
    "git.exe",
    String.raw`Git\cmd\git.exe`,
    String.raw`\Git\cmd\git.exe`,
    "C:git.exe",
    "/usr/bin/git",
  ];

  for (const candidate of invalid) {
    assert.throws(
      () =>
        gitPath({
          env: { GIT_PATH: candidate },
          platform: "win32",
          checkExecutable: () => null,
        }),
      /GIT_PATH must be an absolute path/,
    );
  }
});

test("checks Windows standard install locations from environment and fallbacks", () => {
  const checked = [];
  const resolved = gitPath({
    env: {
      PROGRAMFILES: String.raw`D:\Program Files`,
      "ProgramFiles(x86)": "C:/Program Files (x86)/",
      LOCALAPPDATA: String.raw`C:\Users\dev\AppData\Local`,
    },
    platform: "win32",
    checkExecutable: (candidate) => {
      checked.push(candidate);
      return candidate ===
        String.raw`C:\Users\dev\AppData\Local\Programs\Git\cmd\git.exe`
        ? null
        : "does not exist";
    },
  });

  assert.equal(
    resolved,
    String.raw`C:\Users\dev\AppData\Local\Programs\Git\cmd\git.exe`,
  );
  assert.deepEqual(checked, [
    String.raw`D:\Program Files\Git\cmd\git.exe`,
    String.raw`C:\Program Files (x86)\Git\cmd\git.exe`,
    String.raw`C:\Program Files\Git\cmd\git.exe`,
    String.raw`C:\Users\dev\AppData\Local\Programs\Git\cmd\git.exe`,
  ]);
});

test("ignores non-absolute Windows environment roots and still checks fixed defaults", () => {
  const checked = [];
  const resolved = gitPath({
    env: {
      ProgramFiles: String.raw`.\relative`,
      LocalAppData: String.raw`\drive-relative`,
    },
    platform: "win32",
    checkExecutable: (candidate) => {
      checked.push(candidate);
      return candidate === String.raw`C:\Program Files (x86)\Git\cmd\git.exe`
        ? null
        : "does not exist";
    },
  });

  assert.equal(resolved, String.raw`C:\Program Files (x86)\Git\cmd\git.exe`);
  assert.deepEqual(checked, [
    String.raw`C:\Program Files\Git\cmd\git.exe`,
    String.raw`C:\Program Files (x86)\Git\cmd\git.exe`,
  ]);
});

test("error message lists checked paths and suggests GIT_PATH when git is missing", () => {
  assert.throws(
    () =>
      gitPath({
        env: {},
        platform: "linux",
        checkExecutable: () => "does not exist",
      }),
    /git was not found in \/usr\/bin\/git.*Set GIT_PATH to the absolute path/,
  );
});

test("coverage-report.mjs runs git from an explicit GIT_PATH override", (t) => {
  const realGit = gitPath();
  const root = makeTempDir(t, "coverage-git-path-");
  const customBinDir = path.join(root, "custom-bin");
  mkdirSync(customBinDir);
  // On Windows GIT_PATH points at the real git, since git.exe cannot be
  // copied out of its installation and a symlink needs extra rights. The link
  // is named git because /usr/bin/git on macOS picks its tool by that name.
  const customGit = canSymlink ? path.join(customBinDir, "git") : realGit;
  if (canSymlink) symlinkSync(realGit, customGit);

  const git = (...args) =>
    execFileSync(realGit, args, {
      cwd: root,
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  writeFileSync(path.join(root, "README.md"), "base\n");
  git("add", "README.md");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD");
  writeFileSync(path.join(root, "README.md"), "changed\n");
  git("commit", "-qam", "change");

  mkdirSync(path.join(root, "build/coverage/jest"), { recursive: true });
  const entry = { statementMap: { 0: { start: { line: 1 } } }, s: { 0: 1 } };
  writeFileSync(
    path.join(root, "build/coverage/coverage-final.json"),
    JSON.stringify({ [path.join(root, "src/api/app.ts")]: entry }),
  );
  writeFileSync(
    path.join(root, "build/coverage/jest/coverage-final.json"),
    JSON.stringify({ [path.join(root, "src/web/App.tsx")]: entry }),
  );

  const ok = spawnSync(process.execPath, [coverageReportScript], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      COVERAGE_BASE: base,
      COVERAGE_INPUTS_COMPLETE: "true",
      GIT_PATH: customGit,
    },
  });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /No eligible application source files changed/);

  const bad = spawnSync(process.execPath, [coverageReportScript], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      COVERAGE_BASE: base,
      COVERAGE_INPUTS_COMPLETE: "true",
      GIT_PATH: "git",
    },
  });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /GIT_PATH must be an absolute path/);
});
