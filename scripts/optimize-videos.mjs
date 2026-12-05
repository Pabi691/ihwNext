#!/usr/bin/env node
/**
 * Make the site's videos light enough for mobile data.
 *
 *   npm run videos:optimize             process public/videos
 *   npm run videos:optimize -- --dry    only report what would change
 *
 * For every .mp4 under public/videos (except previews/ and posters/):
 *   • reels (file name contains "reel"): the full reel is re-encoded at 540p
 *     (it plays in a ~380px-wide viewer), and a 6-second silent 360p preview
 *     goes to public/videos/previews/ for the small autoplaying cards.
 *   • every other video: re-encoded at 720p, plus a poster frame in
 *     <folder>/posters/<name>.jpg so a still shows until the video loads
 *     (skipped when a "<name>-poster.jpg" already sits next to the video).
 *   • videos that only ever play muted (MUTED below) lose their audio track.
 *
 * The original is copied once to ../video-originals/ (outside the repo)
 * before it is replaced, and a new file only replaces it when it is smaller.
 * Outputs are tagged "ihw-optimized", so running this again skips them:
 * re-encoding an already compressed video only costs quality.
 *
 * To add a new video: put the full-quality .mp4 in public/videos and run this.
 *
 * Needs ffmpeg and ffprobe (winget install Gyan.FFmpeg), on PATH or set
 * FFMPEG / FFPROBE to their paths.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VIDEOS = path.join(ROOT, "public", "videos");
const BACKUP = path.resolve(ROOT, "..", "video-originals");
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const FFPROBE = process.env.FFPROBE || "ffprobe";
const DRY = process.argv.includes("--dry");
const TAG = "ihw-optimized";

// Played muted with no controls anywhere on the site: the audio is never heard.
const MUTED = [/^our-collection\//, /^men\.mp4$/, /^banner\.mp4$/];

const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error) {
    throw new Error(`${cmd} could not be started (${r.error.code}). Install ffmpeg (winget install Gyan.FFmpeg) or set FFMPEG/FFPROBE.`);
  }
  if (r.status !== 0) throw new Error(`${cmd} failed: ${(r.stderr || "").trim().split("\n").slice(-3).join(" | ")}`);
  return r.stdout;
}

const probe = (file) =>
  JSON.parse(run(FFPROBE, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file]));

// Shorter side capped at `side` (works for portrait reels and landscape heroes).
const capShortSide = (side) =>
  `scale='if(lt(iw,ih),min(${side},iw),-2)':'if(lt(iw,ih),-2,min(${side},ih))'`;

function encode(input, output, { vf, crf, audio, seconds }) {
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", input];
  if (seconds) args.push("-t", String(seconds));
  args.push("-vf", vf, "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-pix_fmt", "yuv420p");
  if (audio) args.push("-c:a", "aac", "-b:a", "64k");
  else args.push("-an");
  args.push("-movflags", "+faststart", "-metadata", `comment=${TAG}`, output);
  run(FFMPEG, args);
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const full = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === "previews" || d.name === "posters" ? [] : walk(full);
    return d.name.toLowerCase().endsWith(".mp4") ? [full] : [];
  });
}

let totalBefore = 0;
let totalAfter = 0;

for (const file of walk(VIDEOS)) {
  const rel = path.relative(VIDEOS, file).split(path.sep).join("/");
  const name = path.basename(file, ".mp4");
  const info = probe(file);
  const before = fs.statSync(file).size;
  const isReel = /reel/i.test(name);
  const hasAudio = info.streams.some((s) => s.codec_type === "audio");
  const keepAudio = hasAudio && !MUTED.some((re) => re.test(rel));
  const optimized = (info.format?.tags?.comment || info.format?.tags?.COMMENT || "") === TAG;

  // Card preview for reels, made from the best copy available.
  if (isReel) {
    const preview = path.join(VIDEOS, "previews", `${name}.mp4`);
    if (!fs.existsSync(preview)) {
      console.log(`  preview  ${rel} → previews/${name}.mp4`);
      if (!DRY) {
        fs.mkdirSync(path.dirname(preview), { recursive: true });
        encode(file, preview, { vf: "scale=360:-2", crf: 30, audio: false, seconds: 6 });
      }
    }
  } else {
    const sibling = path.join(path.dirname(file), `${name}-poster.jpg`);
    const poster = path.join(path.dirname(file), "posters", `${name}.jpg`);
    if (!fs.existsSync(sibling) && !fs.existsSync(poster)) {
      console.log(`  poster   ${rel} → ${path.relative(VIDEOS, poster).split(path.sep).join("/")}`);
      if (!DRY) {
        fs.mkdirSync(path.dirname(poster), { recursive: true });
        run(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-ss", "0.5", "-i", file,
          "-frames:v", "1", "-vf", capShortSide(720), "-q:v", "4", poster]);
      }
    }
  }

  if (optimized) {
    console.log(`  skip     ${rel} (already optimized, ${mb(before)})`);
    totalBefore += before;
    totalAfter += before;
    continue;
  }

  const backup = path.join(BACKUP, rel);
  const tmp = `${file}.tmp.mp4`;
  if (DRY) {
    console.log(`  encode   ${rel} (${mb(before)}${keepAudio ? "" : ", no audio"})`);
    continue;
  }
  if (!fs.existsSync(backup)) {
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.copyFileSync(file, backup);
  }
  encode(file, tmp, isReel
    ? { vf: capShortSide(540), crf: 30, audio: keepAudio }
    : { vf: capShortSide(720), crf: 28, audio: keepAudio });

  const after = fs.statSync(tmp).size;
  if (after < before) {
    fs.renameSync(tmp, file);
    console.log(`  encoded  ${rel}: ${mb(before)} → ${mb(after)} (${Math.round((1 - after / before) * 100)}% smaller)`);
    totalBefore += before;
    totalAfter += after;
  } else {
    fs.unlinkSync(tmp);
    console.log(`  kept     ${rel}: the re-encode was not smaller (${mb(after)} vs ${mb(before)})`);
    totalBefore += before;
    totalAfter += before;
  }
}

if (!DRY) {
  console.log(`\nFull videos: ${mb(totalBefore)} → ${mb(totalAfter)}. Originals: ${BACKUP}`);
}
