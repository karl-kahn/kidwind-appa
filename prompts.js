// pattern: functional core
// Shared prompt builders and transcript parsing for session summarization.
// Used by index.js (live summarization), backfill-memory.js, and summarize.js.

function parseTranscript(raw) {
  return raw.split("\n").filter(l => l.trim()).map(l => {
    try { return JSON.parse(l); } catch { return null; }
  }).filter(Boolean);
}

function extractSessionMeta(entries, fallbackDate) {
  const participants = entries.find(e => e.type === "participants");
  const who = participants?.participants?.join(", ") || "unknown";
  const date = entries.find(e => e.type === "session_start")?.timestamp?.slice(0, 10) ||
    fallbackDate || new Date().toISOString().slice(0, 10);
  const transcript = entries
    .filter(e => e.type === "user" || e.type === "assistant")
    .map(e => `${e.type === "user" ? "Student" : "Tutor"}: ${e.message}`)
    .join("\n\n");
  const userMessages = entries.filter(e => e.type === "user");
  return { who, date, transcript, userMessageCount: userMessages.length };
}

function memoryPrompt(date, who, transcript) {
  return `You are a knowledge-base curator for a 6th grade wind turbine design team (Hardy Hawks). Extract the lasting value from this tutoring session into a concise memory entry.

Session: ${date}, participants: ${who}

<transcript>
${transcript}
</transcript>

Write a memory entry in this exact format (skip any section that has nothing to report):

## ${date} — ${who}

**Discoveries**: What the team learned or figured out (concepts, test insights, surprises)
**Design decisions**: Any concrete choices made (blade count, material, dimensions, approach changes)
**Test results**: Any data discussed or recorded (power output, observations, comparisons)
**Open threads**: Questions or next steps the team wants to explore

Rules:
- Be concise — 2-4 bullets per section max
- Use the students' framing, not textbook language
- Only include genuinely new information (don't repeat what's already in the knowledge base)
- Skip sections with nothing to report`;
}

function aiLogPrompt(date, who, transcript) {
  return `You are summarizing a KidWind turbine design session for judges. Read this transcript and produce ONLY the markdown entry below — no preamble, no explanation.

Session date: ${date}
Participants: ${who}

<transcript>
${transcript}
</transcript>

Format:
### ${date} — ${who}

**Topics explored:** [brief list]
**Key student reasoning:** [what the students figured out — their predictions, surprises, tradeoffs they weighed. Use their words when possible.]
**Design decisions made:** [concrete choices, or "none yet" if still exploring]
**Open questions:** [what they want to explore next]

Keep it concise. Focus on the students' thinking, not the tutor's explanations.`;
}

function combinedPrompt(date, who, transcript) {
  return `You are a knowledge-base curator for a 6th grade wind turbine design team (Hardy Hawks). Extract the lasting value from this tutoring session.

Session: ${date}, participants: ${who}

<transcript>
${transcript}
</transcript>

Produce TWO outputs separated by the exact line "---AI-LOG---":

FIRST — a memory entry for the team knowledge base:

## ${date} — ${who}

**Discoveries**: What the team learned or figured out (concepts, test insights, surprises)
**Design decisions**: Any concrete choices made (blade count, material, dimensions, approach changes)
**Test results**: Any data discussed or recorded (power output, observations, comparisons)
**Open threads**: Questions or next steps the team wants to explore

SECOND — after the ---AI-LOG--- line, a competition judge-facing AI interaction log entry:

### ${date} — ${who}

**Topics explored:** [brief list of concepts/questions discussed]
**Key student reasoning:** [what the students figured out, in their words — predictions, surprises, tradeoffs]
**Design decisions made:** [any concrete choices: blade count, material, dimensions, test plans]
**Open questions:** [what they want to explore next time]

Rules for both:
- Be concise — 2-4 bullets per section max
- Use the students' framing, not textbook language
- Only include genuinely new information
- Skip sections with nothing to report
- Focus the AI log on the students' thinking process, not the AI's explanations
- If the session contains no genuinely new information (just greetings, off-topic chat, or very brief interaction), output an empty response — do not generate filler entries`;
}

module.exports = { parseTranscript, extractSessionMeta, memoryPrompt, aiLogPrompt, combinedPrompt };
