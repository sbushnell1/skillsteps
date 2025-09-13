// components/TestRunner.tsx
"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";

type PlanItem = { id: string; title: string; difficulty: "basic" | "intermediate" | "stretch" };

type Props = {
  subject: string;
  subjectSlug: string;
  skillSlug: string;
  skillTitle: string;
  level: string;   // e.g. "y6"
  age: number;
  total?: number;  // default 20
  showHeader?: boolean; // default true
};

type QA = {
  i: number;
  question: string;
  userAnswer?: string;
  correctAnswer?: string;
  correct?: boolean;
  rationale?: string;
};

/** Safe fetch that only parses JSON if the response is JSON. Throws helpful errors otherwise. */
/** Safe fetch that only parses JSON if the response is JSON. Throws helpful errors otherwise. */
function hasErrorString(x: unknown): x is { error: string } {
  return typeof x === "object" && x !== null && typeof (x as { error?: unknown }).error === "string";
}

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const ct = res.headers.get("content-type") || "";
  const isJSON = ct.includes("application/json");

  if (!isJSON) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Expected JSON but got ${ct || "unknown content type"}: ${text.slice(0, 120)}`
    );
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = {};
  }

  if (!res.ok) {
    const msg = hasErrorString(body) ? body.error : res.statusText;
    throw new Error(`HTTP ${res.status}: ${msg}`);
  }

  return body as T;
}


export default function TestRunner(props: Props) {
  const router = useRouter();

  const total = props.total ?? 20;
  const showHeader = props.showHeader ?? true;

  // run state
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<PlanItem[]>([]);
  const [index, setIndex] = useState(0);
  const [items, setItems] = useState<QA[]>([]);
  const [score, setScore] = useState(0);

  // feedback-then-next flow
  const [awaitingNext, setAwaitingNext] = useState(false);
  const [pendingNextQ, setPendingNextQ] = useState<string | null>(null);
  const [lastMarked, setLastMarked] = useState<QA | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (started && !awaitingNext) inputRef.current?.focus();
  }, [started, index, awaitingNext]);

  const header = useMemo(
    () => `Test — ${props.subject} · ${props.skillTitle}`,
    [props.subject, props.skillTitle]
  );

  const start = async () => {
    setStarted(true);
    setLoading(true);
    setIndex(0);
    setItems([]);
    setScore(0);
    setLastMarked(null);
    setAwaitingNext(false);
    setPendingNextQ(null);

    try {
      type InitResp = {
        plan: PlanItem[];
        first: { index: number; question: string };
        total: number;
      };

      const data = await fetchJSON<InitResp>("/api/test/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "init",
          level: props.level,
          subject: props.subjectSlug,
          skill: props.skillSlug,
          age: props.age,
          total,
        }),
      });

      setPlan(data.plan);
      setIndex(data.first.index);
      setItems([{ i: data.first.index, question: data.first.question }]);
    } catch (e) {
      console.error(e);
      alert("Could not start test. Please try again.");
      setStarted(false);
    } finally {
      setLoading(false);
    }
  };

  const [input, setInput] = useState("");

  const submit = async () => {
    if (!started || loading || awaitingNext) return;
    const cur = items[index];
    const answer = input.trim();
    if (!answer) return;

    setLoading(true);
    try {
      type GradeNext = {
        finish: false;
        correct: boolean;
        correctAnswer: string;
        rationale: string;
        next: { index: number; question: string };
      };
      type GradeFinish = {
        finish: true;
        correct: boolean;
        correctAnswer: string;
        rationale: string;
        score: number;
        total: number;
        runId?: string;
      };

      const data = await fetchJSON<GradeNext | GradeFinish>("/api/test/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "grade",
          plan,
          index,
          last: { question: cur.question, userAnswer: answer },
          history: items
            .slice(0, index)
            .filter((x) => x.userAnswer !== undefined)
            .map((x) => ({
              i: x.i,
              question: x.question,
              userAnswer: x.userAnswer!,
              correct: !!x.correct,
              correctAnswer: x.correctAnswer ?? "",
            })),
          level: props.level,
          subject: props.subjectSlug,
          skill: props.skillSlug,
          age: props.age,
        }),
      });

      // friendlier copy
      const tidy = (s?: string) =>
        String(s ?? "")
          .replace(/\b[Tt]he learner\b/g, "You")
          .replace(/\bHe\/she\b/gi, "You")
          .replace(/\bTheir\b/g, "Your");

      // fields shared by both GradeNext and GradeFinish — read directly, no 'any'
      const marked: QA = {
        ...cur,
        userAnswer: answer,
        correct: data.correct,
        correctAnswer: data.correctAnswer,
        rationale: tidy(data.rationale),
      };

      const next = [...items];
      next[index] = marked;
      setItems(next);
      setLastMarked(marked);
      setScore((s) => (marked.correct ? s + 1 : s));
      setInput("");

      if (data.finish) {
        // data is GradeFinish here
        const params = new URLSearchParams();
        if (data.runId) params.set("runId", data.runId);
          router.push(
            `/test/${props.subjectSlug}/${props.skillSlug}/result${params.toString() ? `?${params}` : ""}`
        );

        return;
      }

      // else branch: data is GradeNext
      setPendingNextQ(data.next.question);
      setAwaitingNext(true);
    } catch (e) {
      console.error(e);
      alert("Could not submit that answer. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const goNext = () => {
    if (!awaitingNext || !pendingNextQ) return;
    const curr = items[index];
    const nxt: QA = { i: curr.i + 1, question: pendingNextQ };
    setItems((arr) => [...arr, nxt]);
    setIndex((i) => i + 1);
    setAwaitingNext(false);
    setPendingNextQ(null);
    setLastMarked(null);
    setInput("");
    inputRef.current?.focus();
  };

  return (
    <div>
      {showHeader && (
        <>
          <h1 className="h1">{header}</h1>
          <p className="sub">
            20 questions covering core and stretch objectives. Instant marking; score at the end.
          </p>
        </>
      )}

      {!started ? (
        <div className="practice-card" style={{ borderColor: "var(--accent)", maxWidth: 920 }}>
          <div className="practice-row" style={{ alignItems: "center" }}>
            <div className="practice-label">Questions</div>
            <div style={{ fontWeight: 600, fontSize: 18 }}>{total}</div>
          </div>
          <div className="practice-row" style={{ marginTop: 10 }}>
            <div className="practice-label">Level</div>
            <div>
              Year {props.level.replace(/^y/i, "")} (age {props.age})
            </div>
          </div>
          <div style={{ marginTop: 16 }}>
            <button className="composer-btn" onClick={start} disabled={loading}>
              Start Test
            </button>
          </div>
        </div>
      ) : (
        <div className="practice-card" style={{ borderColor: "var(--accent)", maxWidth: 920 }}>
          <div className="practice-top">
            <div>
              Q{items[index]?.i + 1} of {total}
            </div>
            <div>
              Score: {score}/{total}
            </div>
          </div>

          <div className="practice-q">
            <div className="practice-q-title">Question</div>
            <div className="practice-q-body">{items[index]?.question}</div>
          </div>

          {lastMarked && (
            <div className={`practice-mark ${lastMarked.correct ? "ok" : "nope"}`}>
              {lastMarked.correct ? "Correct!" : "Not quite."}
              <div className="practice-mark-sub">
                {lastMarked.correct ? (
                  lastMarked.rationale || "Great job!"
                ) : (
                  <>
                    The answer should be <strong>{lastMarked.correctAnswer}</strong>
                    {lastMarked.rationale ? <> — {lastMarked.rationale}</> : null}
                  </>
                )}
              </div>
            </div>
          )}

          {!awaitingNext ? (
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <input
                ref={inputRef}
                className="composer-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your answer…"
                disabled={loading}
              />
              <button className="composer-btn" type="submit" disabled={loading || !input.trim()}>
                {index + 1 === total ? "Finish" : "Submit"}
              </button>
            </form>
          ) : (
            <div style={{ marginTop: 10 }}>
              <button className="composer-btn" onClick={goNext} disabled={loading}>
                Next question
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
