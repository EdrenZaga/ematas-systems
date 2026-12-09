import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  generateWithGemini,
  parseClassifierJson,
  resolveGeminiModel,
  type TokenUsage,
} from "../src/lib/aiDifficultyServer";
import { getTodayLocalDateString } from "../src/lib/estimator";

interface EvalRow {
  id: string;
  input: string;
  expected: string;
  check: string;
}

interface RowResult {
  id: string;
  expected: string;
  actual: string;
  passed: boolean;
  reason: string;
  usage: TokenUsage;
}

function loadEnvFile(envPath: string): void {
  if (!fs.existsSync(envPath)) {
    return;
  }
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else if (ch !== "\r") {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function readEvalRows(csvPath: string): EvalRow[] {
  const raw = fs.readFileSync(csvPath, "utf8");
  const table = parseCsv(raw);
  if (table.length < 2) {
    throw new Error(`Expected header and data rows in ${csvPath}`);
  }

  const [header, ...dataRows] = table;
  const idIdx = header.indexOf("id");
  const inputIdx = header.indexOf("input");
  const expectedIdx = header.indexOf("expected");
  const checkIdx = header.indexOf("check");

  if ([idIdx, inputIdx, expectedIdx, checkIdx].some((idx) => idx === -1)) {
    throw new Error("CSV must have columns: id,input,expected,check");
  }

  return dataRows.map((row, rowNumber) => ({
    id: (row[idIdx] ?? `row-${rowNumber + 1}`).trim(),
    input: row[inputIdx] ?? "",
    expected: (row[expectedIdx] ?? "").trim(),
    check: (row[checkIdx] ?? "exact match").trim(),
  }));
}

function getPromptCommitHash(repoRoot: string): string {
  try {
    const hash = execSync(
      "git log -n 1 --format=%h -- app/prompts/difficulty-classifier.ts",
      { cwd: repoRoot, encoding: "utf8" },
    ).trim();
    if (!hash) {
      return "uncommitted";
    }
    const dirty = execSync(
      "git status --porcelain -- app/prompts/difficulty-classifier.ts",
      { cwd: repoRoot, encoding: "utf8" },
    ).trim();
    return dirty ? `${hash}-dirty` : hash;
  } catch {
    return "unknown";
  }
}

function sanitizeCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll(/\r?\n/g, " ");
}

function appendResultsMarkdown(
  resultsPath: string,
  entry: {
    date: string;
    promptCommit: string;
    model: string;
    passedCount: number;
    totalCount: number;
    totalUsage: TokenUsage;
    results: RowResult[];
  },
): void {
  const pct =
    entry.totalCount > 0
      ? Math.round((entry.passedCount / entry.totalCount) * 100)
      : 0;

  const headerExists = fs.existsSync(resultsPath);
  const lines: string[] = [];

  if (!headerExists) {
    lines.push("# AI Difficulty Classifier Eval Results", "");
  }

  lines.push(
    `## Eval Run — ${entry.date} (prompt \`${entry.promptCommit}\`)`,
    "",
    `- **Model:** \`${entry.model}\``,
    `- **Score:** **${entry.passedCount}/${entry.totalCount} (${pct}%)**`,
    `- **Token Usage:** prompt ${entry.totalUsage.promptTokens}, output ${entry.totalUsage.outputTokens}, total ${entry.totalUsage.totalTokens}`,
    "",
    "| ID | Expected | Actual | Result | Reason |",
    "| --- | --- | --- | --- | --- |",
  );

  for (const row of entry.results) {
    lines.push(
      `| ${sanitizeCell(row.id)} | ${sanitizeCell(row.expected)} | ${sanitizeCell(row.actual)} | ${row.passed ? "PASS" : "FAIL"} | ${sanitizeCell(row.reason)} |`,
    );
  }

  lines.push("");

  fs.appendFileSync(resultsPath, `${lines.join("\n")}\n`, "utf8");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientApiError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes('"code":429') ||
    message.includes("RESOURCE_EXHAUSTED") ||
    message.includes('"code":503') ||
    message.includes("UNAVAILABLE")
  );
}

async function generateWithRetry(params: {
  apiKey: string;
  model: string;
  description: string;
}) {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await generateWithGemini(params);
    } catch (err) {
      if (attempt < maxAttempts && isTransientApiError(err)) {
        const waitMs = attempt * 20_000;
        console.log(`  Rate-limited/unavailable; waiting ${waitMs / 1000}s before retry...`);
        await sleep(waitMs);
        continue;
      }
      throw err;
    }
  }
  throw new Error("Exhausted retry attempts.");
}

async function main(): Promise<void> {
  const appDir = path.resolve(import.meta.dirname, "..");
  const repoRoot = path.resolve(appDir, "..");
  const csvPath = path.join(repoRoot, "specs", "ai-eval.csv");
  const resultsPath = path.join(repoRoot, "specs", "ai-eval-results.md");

  loadEnvFile(path.join(appDir, ".env.local"));

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error("Error: GEMINI_API_KEY is not set in environment or app/.env.local.");
    process.exit(1);
  }

  const model = resolveGeminiModel();
  const promptCommit = getPromptCommitHash(repoRoot);
  const date = getTodayLocalDateString();
  const rows = readEvalRows(csvPath);

  console.log(
    `Running AI Difficulty Classifier eval (${rows.length} rows, model=${model}, prompt=${promptCommit})...\n`,
  );

  const results: RowResult[] = [];
  const totalUsage: TokenUsage = {
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx];
    if (idx > 0) {
      // Respect Gemini Free Tier 15 RPM limit (~4.2s spacing)
      await sleep(4200);
    }
    let actual = "ERROR";
    let reason = "";
    let usage: TokenUsage = { promptTokens: 0, outputTokens: 0, totalTokens: 0 };

    try {
      const generated = await generateWithRetry({
        apiKey,
        model,
        description: row.input,
      });
      usage = generated.usage;
      const parsed = parseClassifierJson(generated.text);
      if (parsed) {
        actual = parsed.difficulty;
        reason = parsed.reason;
      } else {
        actual = "INVALID_SCHEMA";
        reason = "Model response failed Zod schema validation.";
      }
    } catch (err) {
      actual = "API_ERROR";
      reason = err instanceof Error ? err.message : "Unknown API error";
    }

    totalUsage.promptTokens += usage.promptTokens;
    totalUsage.outputTokens += usage.outputTokens;
    totalUsage.totalTokens += usage.totalTokens;

    const passed =
      row.check === "exact match"
        ? actual === row.expected
        : actual.toLowerCase() === row.expected.toLowerCase();

    results.push({
      id: row.id,
      expected: row.expected,
      actual,
      passed,
      reason,
      usage,
    });

    const tag = passed ? "PASS" : "FAIL";
    console.log(
      `[${tag}] ${row.id} | expected=${row.expected} actual=${actual} | tokens=${usage.totalTokens} | ${reason}`,
    );
  }

  const passedCount = results.filter((r) => r.passed).length;
  const pct =
    results.length > 0 ? Math.round((passedCount / results.length) * 100) : 0;

  console.log(
    `\nScore: ${passedCount}/${results.length} (${pct}%) | Tokens: prompt=${totalUsage.promptTokens}, output=${totalUsage.outputTokens}, total=${totalUsage.totalTokens}`,
  );

  if (results.length > 0 && results.every((r) => r.actual === "API_ERROR")) {
    console.error("All rows failed with API_ERROR; skipping append to specs/ai-eval-results.md.");
    process.exit(1);
  }

  appendResultsMarkdown(resultsPath, {
    date,
    promptCommit,
    model,
    passedCount,
    totalCount: results.length,
    totalUsage,
    results,
  });

  console.log(`Appended results to ${path.relative(repoRoot, resultsPath)}`);
}

main().catch((err) => {
  console.error("Eval runner failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
