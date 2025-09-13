// app/learn/[subject]/[skill]/practice/page.tsx
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SUBJECTS } from "@/data/subjects";
import { getSkill, type SubjectSlug } from "@/data/curriculum";
import { levelForAge } from "@/data/ages";
import PracticeTrainer from "../../../../components/PracticeTrainer";
import { getRecentResults, type ObjectiveWeakness } from "../../../../lib/localStore";

export const dynamic = "force-dynamic";

export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ subject: SubjectSlug; skill: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { subject: subjectSlug, skill: skillSlug } = await params;

  const subject = SUBJECTS.find((s) => s.slug === subjectSlug);
  if (!subject) return notFound();

  const hdrs = await headers();
  const cookieHeader = hdrs.get("cookie") ?? "";
  const ageMatch = cookieHeader.match(/(?:^|;\s*)ss\.age=([^;]*)/);
  const age = ageMatch ? Number(decodeURIComponent(ageMatch[1])) : 10;
  const level = levelForAge(age);

  const skillMeta =
    getSkill(level, subjectSlug, skillSlug) ?? getSkill("y6", subjectSlug, skillSlug);
  if (!skillMeta) return notFound();

  const sp = await (searchParams ?? Promise.resolve({}));
  const wantsWeak =
    (typeof sp.focus === "string" ? sp.focus : "").toLowerCase() === "weak";

  let weaknessIds: string[] = [];
  if (wantsWeak) {
    try {
      const results = await getRecentResults({
        year: level, subject: subjectSlug, skill: skillSlug, limit: 1
      });
      const latest = results[0];
      if (latest?.weaknesses?.length) {
        weaknessIds = latest.weaknesses
          .filter((w: ObjectiveWeakness) => w.consideredWeak)
          .map((w) => w.objectiveId);
      }
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="skill-hub" style={{ "--accent": subject.color } as React.CSSProperties}>
      <h1 className="h1" style={{ textTransform: "capitalize" }}>
        {subject.title} — {skillMeta.title}
      </h1>
      <p className="sub">
        Practise <strong>{skillMeta.title}</strong> at Year {level.replace(/^y/i, "")}. One
        question at a time, with instant marking.
      </p>

      <PracticeTrainer
        subject={subject.title}
        subjectSlug={subjectSlug}
        skillSlug={skillSlug}
        skillTitle={skillMeta.title}
        level={level}
        age={age}
        objectives={skillMeta.objectives ?? []}
        weaknesses={weaknessIds}                 // objectiveIds seeded from latest result
        defaultFocusWeaknesses={wantsWeak}       // defaults toggle ON when ?focus=weak
      />
    </div>
  );
}
