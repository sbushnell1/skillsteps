// lib/localStore.ts
import fs from "node:fs/promises";
import path from "node:path";

export type SavedAnswer = {
  index: number;
  objectiveId: string;
  question: string;
  userAnswer: string;
  correct: boolean;
  correctAnswer: string;
};

export type ObjectiveWeakness = {
  objectiveId: string;
  title: string;
  difficulty: "basic" | "intermediate" | "stretch";
  attempts: number;
  correct: number;
  accuracy: number;
  consideredWeak: boolean;
};

export type TestResult = {
  runId?: string;          // optional for back-compat
  userId: string;          // placeholder
  dateISO: string;
  age: number;
  year: string;            // y1..y6
  subject: string;         // subjectSlug
  skill: string;           // skillSlug
  score: number;
  total: number;
  plan: Array<{ id: string; title: string; difficulty: "basic" | "intermediate" | "stretch" }>;
  answers: SavedAnswer[];
  weaknesses: ObjectiveWeakness[];
};

export type TrendRow = {
  runId: string;
  dateISO: string;
  year: string;
  subject: string;
  skill: string;
  objective: string;        // "__overall__" or objectiveId
  objectiveTitle?: string;  // for objective rows
  questions: number;
  score: number;
  accuracy: number;
};

const ROOT_HISTORY = path.join(process.cwd(), ".data", "tests_history");
const ROOT_LATEST  = path.join(process.cwd(), ".data", "tests_latest");
const ROOT_TRENDS  = path.join(process.cwd(), ".data", "trends");

function key(year: string, subject: string, skill: string) {
  return `${year}__${subject}__${skill}`;
}
function historyPath(year: string, subject: string, skill: string) {
  return path.join(ROOT_HISTORY, key(year, subject, skill) + ".jsonl");
}
function latestPath(year: string, subject: string, skill: string) {
  return path.join(ROOT_LATEST, key(year, subject, skill) + ".json");
}

async function ensureDir(p: string) {
  await fs.mkdir(p, { recursive: true });
}

/** Save (1) append to history and (2) overwrite per-skill latest snapshot */
export async function saveTestResult(res: TestResult): Promise<void> {
  await Promise.all([ensureDir(ROOT_HISTORY), ensureDir(ROOT_LATEST)]);
  const hist = historyPath(res.year, res.subject, res.skill);
  const snap = latestPath(res.year, res.subject, res.skill);

  // append history
  await fs.appendFile(hist, JSON.stringify(res) + "\n", "utf8");
  // overwrite latest snapshot
  await fs.writeFile(snap, JSON.stringify(res, null, 2), "utf8");

  console.log("[results] history →", hist);
  console.log("[results] latest  →", snap);
}

/** Read the newest N from history (for charts/debug) */
export async function getRecentResults(opts: {
  year: string;
  subject: string;
  skill: string;
  limit?: number;
}): Promise<TestResult[]> {
  const file = historyPath(opts.year, opts.subject, opts.skill);
  try {
    const raw = await fs.readFile(file, "utf8");
    const lines = raw.split("\n").filter(Boolean);
    const parsed = lines.map((l) => JSON.parse(l) as TestResult);
    parsed.sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1));
    return parsed.slice(0, opts.limit ?? 10);
  } catch (e: unknown) {
    const err = e as NodeJS.ErrnoException;
    if (err?.code === "ENOENT") return [];
    throw err;
  }
}

/** Get the single latest snapshot for a skill (used by Learn + Results page) */
export async function getLatestResult(opts: {
  year: string;
  subject: string;
  skill: string;
}): Promise<TestResult | null> {
  const file = latestPath(opts.year, opts.subject, opts.skill);
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw) as TestResult;
  } catch (e: unknown) {
    const err = e as NodeJS.ErrnoException;
    if (err?.code === "ENOENT") return null;
    throw err;
  }
}

/* ---------- Trends (chart-friendly “ALL” dataset) ---------- */

const TRENDS_FILE = path.join(ROOT_TRENDS, "all.jsonl");

export async function saveTrendRows(rows: TrendRow[]): Promise<void> {
  if (!rows.length) return;
  await ensureDir(ROOT_TRENDS);
  await fs.appendFile(
    TRENDS_FILE,
    rows.map((r) => JSON.stringify(r)).join("\n") + "\n",
    "utf8"
  );
  console.log("[trends] +", rows.length, "rows →", TRENDS_FILE);
}

export async function getTrendRows(opts?: {
  subject?: string;
  skill?: string;
  objective?: string;  // "__overall__" or objectiveId
  sinceISO?: string;
  limit?: number;
}): Promise<TrendRow[]> {
  try {
    const raw = await fs.readFile(TRENDS_FILE, "utf8");
    const rows: TrendRow[] = raw.split("\n").filter(Boolean).map((l) => JSON.parse(l));

    let filtered = rows;
    if (opts?.subject)   filtered = filtered.filter(r => r.subject === opts.subject);
    if (opts?.skill)     filtered = filtered.filter(r => r.skill === opts.skill);
    if (opts?.objective) filtered = filtered.filter(r => r.objective === opts.objective);

    const sinceISO = opts?.sinceISO; // narrow first to fix TS “possibly undefined”
    if (sinceISO) filtered = filtered.filter(r => r.dateISO >= sinceISO);

    filtered.sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1));
    return opts?.limit ? filtered.slice(0, opts.limit) : filtered;
  } catch (e: unknown) {
    const err = e as NodeJS.ErrnoException;
    if (err?.code === "ENOENT") return [];
    throw err;
  }
}
