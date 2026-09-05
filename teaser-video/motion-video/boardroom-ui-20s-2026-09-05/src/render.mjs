import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const rough = process.argv[2] === "rough";
const name = rough ? "rough" : "final";
const master = `renders/boardroom-ui-20s-${name}-master.mp4`;
const output = `renders/boardroom-ui-20s-${name}.mp4`;
mkdirSync("renders", { recursive: true });
const log = [];
function run(command, args) {
  log.push([command, ...args].join(" "));
  const result = spawnSync(command, args, {
    encoding: "utf8",
    timeout: 300000,
  });
  log.push(result.stdout || "", result.stderr || "");
  writeFileSync(`renders/render-${name}.log`, log.join("\n"));
  if (result.error || result.status !== 0) {
    throw (
      result.error ||
      new Error(`Failed: ${command}. See renders/render-${name}.log`)
    );
  }
}
run("./node_modules/.bin/remotion", [
  "render",
  "src/index.ts",
  "BoardroomWebsite",
  master,
  '--props={"withAudio":false}',
  "--codec=h264",
  "--muted",
  `--crf=${rough ? 23 : 18}`,
  "--pixel-format=yuv420p",
  "--image-format=png",
  "--color-space=bt709",
  "--concurrency=4",
  "--log=error",
  ...(rough ? ["--scale=0.5"] : []),
]);
// Re-encode from the original PCM mix so AAC padding does not extend the container.
run("ffmpeg", [
  "-hide_banner",
  "-loglevel",
  "error",
  "-y",
  "-i",
  master,
  "-i",
  "public/audio/sizzle-mix.wav",
  "-map",
  "0:v:0",
  "-map",
  "1:a:0",
  "-c:v",
  "copy",
  "-c:a",
  "aac",
  "-b:a",
  "192k",
  "-t",
  "20",
  "-movflags",
  "+faststart",
  output,
]);
console.log(output);
