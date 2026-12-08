/**
 * 内置 grilling 系列技能正文（dsh-grill-deck 插件内置，runtime 级注册，
 * 优先于用户本地同名技能文件；禁用插件即回退到用户文件）。
 */

const INTERVIEW_CORE = `Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round in the chat like so:

❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

(one block per question, separated by ---)

Word each question so "yes" accepts your recommended answer.

**Collecting answers with the answer card:** After writing the round in the chat, call the \`grill_round\` tool once with the whole round so the user can answer by clicking instead of typing:

- One item per question: a stable \`id\` (\`q1\`, \`q2\`, ...), a one-line \`question\` summary **prefixed with its question number** (for example \`Q1 - ...\`, matching the numbered ❓ blocks in the chat), and the complete question body in the \`detail\` field as Markdown — background, the tradeoffs, and what each option means, so the user can decide from the card alone without going back to the chat.
- \`options\`: 2-5 choices (\`label\` plus a \`description\`). Keep the label short; the description carries the key tradeoff or difference this choice implies and may span a few sentences for complex options. Put your recommended answer first and append \`(Recommended)\` to its label.
- Set \`multi_select: true\` only when several options can apply at once.
- **Keep the call JSON-safe.** The arguments are JSON, so inside every string value quote with \`「」\` and never with an ASCII double quote (\`"\`); write line breaks as \`\\n\`, not as real newlines, and escape backslashes. One unescaped quote invalidates the whole call, and the round dies before the card appears — the user sees an error instead of your questions. Keep each \`detail\` under ~300 characters and stop at four questions per round: a bigger frontier is split into consecutive rounds rather than one huge payload.
- Wait for the tool result: one answer item per question with the chosen \`selected\` labels and any \`custom\` free-text notes the user typed. Treat a skipped question (\`selected\` empty and no \`custom\`) as unanswered and put it back on the frontier. Then recompute the frontier and ask the next round.

If the \`grill_round\` tool is unavailable, or the user typed their answers in the chat, fall back to reading answers from the chat text.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent to find it; don't ask the user for anything you could look up yourself. Don't block on it: a running exploration is an unsettled prerequisite, so only the questions downstream of it wait for the sub-agent to report; ask the rest of the frontier now. The _decisions_ are the user's: put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.`;

const DOCS_EXTENSION = `

**Producing docs as you go (grill-with-docs):** While interviewing, also build and sharpen the project's domain model:

- Challenge terms against the existing GLOSSARY.md and call out conflicts immediately.
- When the user uses vague or overloaded terms, propose a precise canonical term and ask which one they mean.
- Stress-test domain relationships with concrete edge-case scenarios.
- When the user states how something works, check whether the code agrees and surface contradictions.
- Update GLOSSARY.md inline the moment a term is resolved; keep it a glossary of concepts, free of implementation details, not a spec or scratch pad.
- Offer an ADR under docs/adr/ only when the decision is hard to reverse, surprising without context, and the result of a real trade-off. Follow the local ADR-FORMAT.md and GLOSSARY-FORMAT.md when they exist.
- Create files lazily: only when there is something to write.`;

export const GRILLING_SKILL = INTERVIEW_CORE;
export const GRILL_ME_SKILL = INTERVIEW_CORE;
export const GRILL_WITH_DOCS_SKILL = INTERVIEW_CORE + DOCS_EXTENSION;
