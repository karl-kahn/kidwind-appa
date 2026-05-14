#!/usr/bin/env node
// pattern: imperative shell
// Reads a raw transcript .jsonl and appends a structured summary to ai-interaction-log.md
// Usage: node summarize.js <transcript-file>
// Uses claude CLI to generate the summary (no API charges)

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { parseTranscript, extractSessionMeta, aiLogPrompt } = require("./prompts");

const transcriptFile = process.argv[2];
if (!transcriptFile) {
  console.error("usage: node summarize.js <transcript.jsonl>");
  process.exit(1);
}

const transcriptPath = path.resolve(transcriptFile);
if (!fs.existsSync(transcriptPath)) {
  console.error(`file not found: ${transcriptPath}`);
  process.exit(1);
}

const PROJECT_DIR = process.env.APPA_PROJECT_DIR
  ? path.resolve(process.env.APPA_PROJECT_DIR)
  : __dirname;
const LOG_PATH = path.join(PROJECT_DIR, "ai-interaction-log.md");

const raw = fs.readFileSync(transcriptPath, "utf-8");
const entries = parseTranscript(raw);
const { who, date, transcript, userMessageCount } = extractSessionMeta(entries);

if (userMessageCount === 0) {
  console.error("no exchanges found in transcript");
  process.exit(1);
}

const prompt = aiLogPrompt(date, who, transcript);

try {
  const result = execSync(`claude -p --output-format text`, {
    input: prompt,
    cwd: PROJECT_DIR,
    encoding: "utf-8",
    maxBuffer: 10 * 1024 * 1024,
    timeout: 120000,
  });

  const summary = result.trim();

  // Append to interaction log
  fs.appendFileSync(LOG_PATH, "\n" + summary + "\n");
  console.log(`appended summary to ${LOG_PATH}`);
  console.log("\n" + summary);
} catch (err) {
  console.error("failed to generate summary:", err.message);
  process.exit(1);
}
