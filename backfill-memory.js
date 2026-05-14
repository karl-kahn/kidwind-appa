#!/usr/bin/env node
// pattern: imperative shell
// One-time script: process existing JSONL transcripts to seed shared-memory.md

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { parseTranscript, extractSessionMeta, memoryPrompt } = require("./prompts");

const PROJECT_DIR = process.env.APPA_PROJECT_DIR
  ? path.resolve(process.env.APPA_PROJECT_DIR)
  : __dirname;
const TRANSCRIPTS_DIR = path.join(PROJECT_DIR, "transcripts");
const SHARED_MEMORY_FILE = path.join(__dirname, "shared-memory.md");

function getTranscriptFiles() {
  try {
    return fs.readdirSync(TRANSCRIPTS_DIR)
      .filter(f => f.endsWith(".jsonl"))
      .sort(); // chronological by filename (YYYY-MM-DD prefix)
  } catch {
    return [];
  }
}

function summarizeOne(filepath, filename) {
  return new Promise((resolve, reject) => {
    const raw = fs.readFileSync(filepath, "utf-8");
    const entries = parseTranscript(raw);
    const { who, date, transcript, userMessageCount } = extractSessionMeta(entries, filename.slice(0, 10));

    if (userMessageCount < 2) {
      console.log(`  skip ${filename} (${userMessageCount} user messages)`);
      resolve(null);
      return;
    }

    const prompt = memoryPrompt(date, who, transcript);

    const args = ["-p", prompt, "--output-format", "text", "--max-turns", "1"];
    const cleanEnv = {
      HOME: process.env.HOME,
      PATH: process.env.PATH,
      ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    };

    console.log(`  summarizing ${filename} (${who}, ${userMessageCount} messages)...`);
    const child = spawn("claude", args, { env: cleanEnv, stdio: ["pipe", "pipe", "pipe"] });

    let output = "";
    child.stdout.on("data", chunk => { output += chunk.toString(); });
    child.stderr.on("data", chunk => {
      const text = chunk.toString().trim();
      if (text) console.error(`  [stderr] ${text}`);
    });

    child.on("close", code => {
      if (code !== 0 || !output.trim()) {
        console.error(`  failed: exit ${code}`);
        resolve(null);
        return;
      }
      // Only accept structured memory entries (## heading)
      if (!output.trim().startsWith("##")) {
        console.log(`  nothing worth recording`);
        resolve(null);
        return;
      }
      resolve(output.trim());
    });
  });
}

async function main() {
  const files = getTranscriptFiles();
  console.log(`Found ${files.length} transcript(s) in ${TRANSCRIPTS_DIR}`);

  if (files.length === 0) {
    console.log("Nothing to backfill.");
    return;
  }

  let appended = 0;
  // Process sequentially to avoid hammering the API
  for (const f of files) {
    const summary = await summarizeOne(path.join(TRANSCRIPTS_DIR, f), f);
    if (summary) {
      fs.appendFileSync(SHARED_MEMORY_FILE, "\n" + summary + "\n");
      appended++;
      console.log(`  -> appended (${summary.length} chars)`);
    }
  }

  console.log(`\nDone. ${appended}/${files.length} transcripts summarized into ${SHARED_MEMORY_FILE}`);
}

main().catch(err => {
  console.error("Backfill failed:", err);
  process.exit(1);
});
