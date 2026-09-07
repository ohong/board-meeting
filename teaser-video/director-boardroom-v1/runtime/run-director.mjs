#!/usr/bin/env node

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "esbuild";
import { createFalClient } from "@fal-ai/client";
import { chromium } from "playwright-core";
import { createDirectorServer } from "./server.mjs";

const execFileAsync = promisify(execFile);
const runtimeDir = dirname(fileURLToPath(import.meta.url));
const projectDir = resolve(runtimeDir, "..");
const repoDir = resolve(runtimeDir, "../../..");
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const model = "minimax/h3-max/director";
const hardSessionMs = 145_000;
const absoluteDeadlineMs = 178_000;
const imageTypes = new Map([[".png", "image/png"], [".jpg", "image/jpeg"], [".jpeg", "image/jpeg"], [".webp", "image/webp"]]);

const help = `Capture fal MiniMax H3 Max Director WebRTC to WebM.

Usage:
  npm run capture -- --image <path|https-url|data-uri> --cues <cues.json> [options]
  npm run capture -- --image <path|https-url|data-uri> --prompt-file <prompt.txt> [options]

Options:
  --prompt <text>          Single prompt instead of --cues/--prompt-file
  --duration <seconds>     Safety stop after recording starts, 10-75 (default 70)
  --resolution <value>     480p or 768p (default 768p)
  --aspect-ratio <value>   16:9, 9:16, or 1:1 (default 16:9)
  --memory <segments>      1-50 (default 12)
  --seed <integer>         Optional seed
  --output-dir <path>      New directory under director-boardroom-v1
  --dry-run                Validate only; no fal session
  --self-test              Local smoke test; no fal session

In a TTY, enter a line for a live prompt update or /stop. FAL_KEY is read only by the local server.`;

function parseArgs(argv) {
  const values = new Map();
  const flags = new Set();
  const names = new Set(["image", "cues", "prompt", "prompt-file", "duration", "resolution", "aspect-ratio", "memory", "seed", "output-dir"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (["--dry-run", "--self-test", "--help", "-h"].includes(arg)) {
      flags.add(arg === "-h" ? "--help" : arg);
      continue;
    }
    if (!arg.startsWith("--") || !names.has(arg.slice(2))) throw new Error(`unknown argument: ${arg}`);
    const name = arg.slice(2);
    if (values.has(name)) throw new Error(`${arg} may only be provided once`);
    const value = argv[++i];
    if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
    values.set(name, value);
  }
  return { flags, values };
}

function integer(values, name, fallback, min, max) {
  const raw = values.get(name) ?? String(fallback);
  if (!/^\d+$/.test(raw)) throw new Error(`--${name} must be an integer from ${min} through ${max}`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`--${name} must be an integer from ${min} through ${max}`);
  return value;
}

function prompt(value, label) {
  if (typeof value !== "string" || value.trim().length < 1 || value.length > 50_000) throw new Error(`${label} must contain 1 to 50000 characters`);
  return value.trim();
}

async function prepareImage(value, cwd, encode) {
  if (value.startsWith("data:")) {
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
    if (!match || match[2].length > 28_000_000) throw new Error("image data URI must be base64 PNG/JPEG/WEBP under 20 MiB");
    return {
      summary: { source: "data-uri", type: `image/${match[1]}` },
      upload: encode ? { bytes: Buffer.from(match[2], "base64"), name: "opening-frame.png", type: `image/${match[1]}` } : undefined,
    };
  }
  if (/^[A-Za-z][A-Za-z\d+.-]*:\/\//.test(value)) {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("image URL must use HTTPS without credentials or a fragment");
    return { apiValue: url.toString(), summary: { source: "https-url", url: url.toString() } };
  }
  const path = resolve(cwd, value);
  const type = imageTypes.get(extname(path).toLowerCase());
  if (!type) throw new Error("local image must be PNG, JPG, JPEG, or WEBP");
  const bytes = await readFile(path);
  if (bytes.length > 20 * 1024 * 1024) throw new Error("local image exceeds 20 MiB");
  return {
    summary: { bytes: bytes.length, path, source: "local-file", type },
    upload: encode ? { bytes, name: basename(path), type } : undefined,
  };
}

async function resolveImageUrl(image, key) {
  if (image.apiValue) return image.apiValue;
  if (!image.upload) throw new Error("opening image is not prepared for upload");
  process.stdout.write("Uploading opening frame through the server-side fal client.\n");
  const client = createFalClient({ credentials: key });
  const url = await client.storage.upload(new File([image.upload.bytes], image.upload.name, { type: image.upload.type }));
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("fal storage returned an invalid opening-frame URL");
  process.stdout.write("Opening frame uploaded; browser will receive only its HTTPS URL.\n");
  return parsed.toString();
}

async function configFrom(argv, cwd = process.cwd()) {
  const { flags, values } = parseArgs(argv);
  if (flags.has("--help") || flags.has("--self-test")) return { help: flags.has("--help"), selfTest: flags.has("--self-test") };
  const image = values.get("image");
  if (!image) throw new Error("--image is required");
  const sources = ["cues", "prompt", "prompt-file"].filter((name) => values.has(name));
  if (sources.length !== 1) throw new Error("provide exactly one of --cues, --prompt, or --prompt-file");
  let cues;
  if (values.has("cues")) {
    const parsed = JSON.parse(await readFile(resolve(cwd, values.get("cues")), "utf8"));
    if (!Array.isArray(parsed) || parsed.length < 2 || parsed.length > 20) throw new Error("--cues must be a JSON array of 2 to 20 strings");
    cues = parsed.map((value, index) => prompt(value, `cue ${index + 1}`));
  } else if (values.has("prompt-file")) {
    cues = [prompt(await readFile(resolve(cwd, values.get("prompt-file")), "utf8"), "prompt file")];
  } else cues = [prompt(values.get("prompt"), "prompt")];
  const resolution = values.get("resolution") ?? "768p";
  if (!new Set(["480p", "768p"]).has(resolution)) throw new Error("--resolution must be 480p or 768p");
  const aspectRatio = values.get("aspect-ratio") ?? "16:9";
  if (!new Set(["16:9", "9:16", "1:1"]).has(aspectRatio)) throw new Error("--aspect-ratio must be 16:9, 9:16, or 1:1");
  const timestamp = new Date().toISOString().replaceAll(":", "-").replace(".000", "");
  const outputDir = resolve(cwd, values.get("output-dir") ?? join(projectDir, "runs", timestamp));
  if (outputDir === projectDir || !outputDir.startsWith(`${projectDir}${sep}`)) throw new Error(`--output-dir must be a new directory under ${projectDir}`);
  return {
    aspectRatio,
    cues,
    dryRun: flags.has("--dry-run"),
    durationSeconds: integer(values, "duration", 70, 10, 75),
    image: await prepareImage(image, cwd, !flags.has("--dry-run")),
    memory: integer(values, "memory", 12, 1, 50),
    outputDir,
    resolution,
    seed: values.has("seed") ? integer(values, "seed", 0, 0, 2_147_483_647) : null,
  };
}

async function falKey() {
  if (process.env.FAL_KEY?.trim()) return process.env.FAL_KEY.trim();
  const path = join(repoDir, ".env.local");
  const source = await readFile(path, "utf8").catch(() => "");
  for (const line of source.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?FAL_KEY\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    let value = match[1];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    if (value.trim()) return value.trim();
  }
  throw new Error(`FAL_KEY is missing from the environment and ${path}`);
}

async function bundleClient() {
  const result = await build({ bundle: true, entryPoints: [join(runtimeDir, "public", "director-client.js")], format: "iife", logLevel: "silent", platform: "browser", target: ["chrome120"], write: false });
  if (!result.outputFiles?.[0]) throw new Error("browser bundle produced no output");
  return result.outputFiles[0].text;
}

function timed(promise, ms, message) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })]).finally(() => clearTimeout(timer));
}

async function probe(path, expected) {
  const { stdout } = await execFileAsync("/opt/homebrew/bin/ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=index,codec_name,codec_type,width,height,r_frame_rate", "-of", "json", path], { timeout: 15_000 });
  const { stdout: firstPacketStdout } = await execFileAsync("/opt/homebrew/bin/ffprobe", ["-v", "error", "-select_streams", "v:0", "-read_intervals", "%+#1", "-show_entries", "packet=pts_time", "-of", "json", path], { timeout: 15_000 });
  const report = JSON.parse(stdout);
  const firstPacket = JSON.parse(firstPacketStdout);
  const durationSeconds = Number(report?.format?.duration);
  const firstVideoPacketSeconds = Number(firstPacket?.packets?.[0]?.pts_time);
  const videoContentSeconds = durationSeconds - firstVideoPacketSeconds;
  const checks = {
    audio: report.streams?.some((stream) => stream.codec_type === "audio") === true,
    containerDuration: Number.isFinite(durationSeconds) && durationSeconds <= expected + 45,
    video: report.streams?.some((stream) => stream.codec_type === "video") === true,
    videoContentDuration: Number.isFinite(videoContentSeconds) && videoContentSeconds >= expected - 5,
  };
  return { checks, durationSeconds, firstVideoPacketSeconds, passed: Object.values(checks).every(Boolean), probe: report, videoContentSeconds };
}

async function remuxRecording(path) {
  const rawPath = path.replace(/\.webm$/i, ".raw.webm");
  await rename(path, rawPath);
  await execFileAsync("/opt/homebrew/bin/ffmpeg", ["-hide_banner", "-loglevel", "warning", "-i", rawPath, "-map", "0", "-c", "copy", path], { timeout: 30_000 });
  return rawPath;
}

async function capture(config) {
  const key = await falKey();
  const imageUrl = await resolveImageUrl(config.image, key);
  await access(chromePath);
  await mkdir(dirname(config.outputDir), { recursive: true });
  await mkdir(config.outputDir, { recursive: false });
  const sessionToken = randomBytes(32).toString("base64url");
  const server = await createDirectorServer({ bundle: await bundleClient(), falKey: key, indexPath: join(runtimeDir, "public", "index.html"), outputDir: config.outputDir, sessionToken });
  const sessionPath = join(config.outputDir, "session.json");
  const publicConfig = { aspectRatio: config.aspectRatio, cueCount: config.cues.length, durationSafetyStopSeconds: config.durationSeconds, image: config.image.summary, memory: config.memory, model, resolution: config.resolution, seed: config.seed, startedAt: new Date().toISOString() };
  await writeFile(sessionPath, `${JSON.stringify({ ...publicConfig, status: "starting" }, null, 2)}\n`, { flag: "wx" });
  let browser;
  let page;
  let terminal;
  let durationTimer;
  let hardTimer;
  const started = Date.now();
  try {
    browser = await chromium.launch({ executablePath: chromePath, headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
    page = await browser.newPage();
    page.on("pageerror", (error) => process.stderr.write(`Browser error: ${error.message}\n`));
    await page.goto(server.origin, { waitUntil: "load" });
    await page.evaluate((value) => window.directorCapture.start(value), { aspectRatio: config.aspectRatio, cues: config.cues, imageSummary: config.image.summary, imageUrl, memory: config.memory, negotiationTimeoutMs: 75_000, prompt: config.cues[0], resolution: config.resolution, seed: config.seed, sessionToken });
    process.stdout.write(`Director session opening; events: ${server.eventsPath}\n`);
    hardTimer = setTimeout(() => void page.evaluate(() => window.directorCapture.requestStop("hard_session_limit")).catch(() => undefined), hardSessionMs);
    const recording = await timed(page.evaluate(() => window.directorCapture.whenRecording()), 100_000, "WebRTC did not begin recording within 100 seconds");
    process.stdout.write(`Recording started (${recording.mimeType}).\n`);
    if (config.cues.length === 1) {
      durationTimer = setTimeout(() => void page.evaluate(() => window.directorCapture.requestStop("duration_reached")).catch(() => undefined), config.durationSeconds * 1_000);
    }
    if (process.stdin.isTTY) {
      terminal = (await import("node:readline")).createInterface({ input: process.stdin, output: process.stdout, prompt: "director> " });
      terminal.on("line", async (line) => {
        try {
          if (line.trim() === "/stop") await page.evaluate(() => window.directorCapture.requestStop("terminal_stop"));
          else if (line.trim()) {
            const result = await page.evaluate((value) => window.directorCapture.updatePrompt(value, "terminal"), line);
            process.stdout.write(`Sent prompt version ${result.promptVersion}.\n`);
          }
        } catch (error) { process.stderr.write(`Prompt update failed: ${error.message}\n`); }
        terminal.prompt();
      });
      terminal.prompt();
    }
    const result = await timed(page.evaluate(() => window.directorCapture.whenDone()), Math.max(1, absoluteDeadlineMs - (Date.now() - started)), "capture exceeded the 178-second deadline");
    const rawRecordingPath = await remuxRecording(server.recordingPath);
    const verification = { ...(await probe(server.recordingPath, config.durationSeconds)), rawRecordingPath };
    const verificationPath = join(config.outputDir, "verification.json");
    await writeFile(verificationPath, `${JSON.stringify(verification, null, 2)}\n`, { flag: "wx" });
    await writeFile(sessionPath, `${JSON.stringify({ ...publicConfig, completedAt: new Date().toISOString(), result, status: verification.passed ? "completed" : "verification_failed", verification: basename(verificationPath) }, null, 2)}\n`);
    if (!verification.passed) throw new Error(`WebM verification failed; inspect ${verificationPath}`);
    process.stdout.write(`Saved ${server.recordingPath}\nDuration ${verification.durationSeconds.toFixed(3)}s; audio and video verified.\n`);
  } catch (error) {
    await writeFile(sessionPath, `${JSON.stringify({ ...publicConfig, error: error.message, failedAt: new Date().toISOString(), status: "failed" }, null, 2)}\n`).catch(() => undefined);
    throw error;
  } finally {
    clearTimeout(durationTimer);
    clearTimeout(hardTimer);
    terminal?.close();
    await browser?.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
}

async function selfTest() {
  const bundle = await bundleClient();
  assert.ok(bundle.includes("directorCapture"));
  const directory = await mkdtemp(join(tmpdir(), "boardroom-director-test-"));
  const token = randomBytes(16).toString("hex");
  const server = await createDirectorServer({ bundle, falKey: "test", indexPath: join(runtimeDir, "public", "index.html"), outputDir: directory, sessionToken: token });
  try {
    assert.equal((await fetch(server.origin)).status, 200);
    assert.equal((await fetch(`${server.origin}/api/events`, { method: "POST", body: "{}" })).status, 401);
    const headers = { "content-type": "application/json", "x-director-session": token };
    assert.equal((await fetch(`${server.origin}/api/events`, { method: "POST", headers, body: JSON.stringify({ type: "self_test" }) })).status, 202);
    assert.equal((await fetch(`${server.origin}/api/recording/chunk?sequence=0`, { method: "POST", headers, body: "webm-test" })).status, 202);
    assert.equal((await fetch(`${server.origin}/api/recording/complete`, { method: "POST", headers, body: JSON.stringify({ chunks: 1, mimeType: "video/webm" }) })).status, 201);
    assert.match(await readFile(server.eventsPath, "utf8"), /self_test/);
  } finally {
    await server.close();
    await execFileAsync("/usr/bin/trash", [directory]).catch(() => undefined);
  }
  process.stdout.write("Self-test passed; no fal request was made.\n");
}

async function main() {
  const config = await configFrom(process.argv.slice(2));
  if (config.help) return process.stdout.write(`${help}\n`);
  if (config.selfTest) return selfTest();
  if (config.dryRun) return process.stdout.write(`${JSON.stringify({ aspectRatio: config.aspectRatio, cueCount: config.cues.length, durationSafetyStopSeconds: config.durationSeconds, image: config.image.summary, memory: config.memory, mode: "dry-run; no fal session", model, outputDir: config.outputDir, resolution: config.resolution, seed: config.seed }, null, 2)}\n`);
  await capture(config);
}

main().catch((error) => {
  process.stderr.write(`Error: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
