// app/test/[subject]/[skill]/result/page.tsx
import Link from "next/link";
import { headers } from "next/headers";
import { SUBJECTS } from "@/data/subjects";
import { levelForAge } from "@/data/ages";
import type { SubjectSlug } from "@/data/curriculum";
import { getRecentResults, type TestResult } from "../../../../lib/localStore";

export const dynamic = "force-dynamic";

function readCookie(name: string, cookieHeader: string): string | undefined {
  const esc = name.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
  const m = cookieHeader.match(new RegExp(`(?:^|;\\s*)${esc}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

function pct(score: number, total: number) {
  return Math.round((100 * score) / Math.max(1, total));
}

function praise(p: number, subjectTitle: string) {
  if (p >= 90) return { heading: `Amazing — you aced your ${subjectTitle} test! 🎉`, tone: "great" };
  if (p >= 75) return { heading: `Well done — a brilliant score in ${subjectTitle}! 🎉`, tone: "good" };
  if (p >= 60) return { heading: `Nice work — a solid score in ${subjectTitle}!`, tone: "ok" };
  return { heading: `Good effort — keep going in ${subjectTitle}!`, tone: "try" };
}

function weaknessLine(res: TestResult | null) {
  if (!res || !res.weaknesses?.length) return "Keep going — you’re making steady progress!";
  const weak = res.weaknesses
    .filter((w) => w.consideredWeak)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 2);
  if (!weak.length) return "Brilliant — no weaknesses flagged this time!";
  const names = weak.map((w) => w.title.toLowerCase());
  return names.length === 1
    ? `Spend a bit more time on ${names[0]}. You’re nearly there!`
    : `Spend a bit more time on ${names[0]} and ${names[1]}. You’re nearly there!`;
}

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ subject: SubjectSlug; skill: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { subject: subjectSlug, skill: skillSlug } = await params;
  const sp = await searchParams; // ← MUST await in Next 15
  const runIdRaw = sp?.runId;
  const runIdParam = typeof runIdRaw === "string" ? runIdRaw : undefined;

  const hdrs = await headers();
  const cookieHeader = hdrs.get("cookie") ?? "";
  const ageStr = readCookie("ss.age", cookieHeader);
  const age = ageStr ? Number(ageStr) : 10;
  const level = levelForAge(age);

  const recent = await getRecentResults({ year: level, subject: subjectSlug, skill: skillSlug, limit: 10 });
  const result = (runIdParam ? recent.find((r) => r.runId === runIdParam) : recent[0]) ?? null;

  const subject = SUBJECTS.find((s) => s.slug === subjectSlug);
  const subjectTitle = subject?.title ?? subjectSlug[0].toUpperCase() + subjectSlug.slice(1);
  const color = subject?.color ?? "#7c3aed";

  const p = result ? pct(result.score, result.total) : 0;
  const { heading, tone } = praise(p, subjectTitle);

  return (
    <div className="skill-hub" style={{ "--accent": color } as React.CSSProperties}>
      <div style={{ textAlign: "center", maxWidth: 820, margin: "40px auto" }}>
        <h1 className="h1" style={{ marginBottom: 8 }}>Test Complete!</h1>
        <div style={{ fontSize: 40, fontWeight: 800, marginBottom: 24, color: tone === "great" ? "var(--accent)" : undefined }}>
          {p}%
        </div>

        <h2 style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.25, margin: "16px auto 12px", maxWidth: 900 }}>
          {heading}
        </h2>

        <p className="sub" style={{ fontSize: 20, marginTop: 16 }}>
          {weaknessLine(result)}
        </p>

        <div style={{ marginTop: 28, display: "flex", gap: 12, justifyContent: "center" }}>
          <Link className="composer-btn" href={`/learn/${subjectSlug}/${skillSlug}/practice`}>Practice this topic</Link>
          <Link className="chip" href={`/learn/${subjectSlug}/${skillSlug}`}>Back to topic</Link>
          <Link className="chip" href={`/learn/${subjectSlug}`}>Back to {subjectTitle}</Link>
        </div>

        {result && (
          <div style={{ marginTop: 30, opacity: 0.7, fontSize: 14 }}>
            Attempt on {new Date(result.dateISO).toLocaleString()} • Score {result.score}/{result.total}
          </div>
        )}
      </div>
    </div>
  );
}
