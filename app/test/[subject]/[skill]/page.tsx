// app/test/[subject]/[skill]/page.tsx
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { SUBJECTS } from "@/data/subjects";
import { getSkill, type SubjectSlug } from "@/data/curriculum";
import { levelForAge } from "@/data/ages";
import TestRunner from "../../../components/TestRunner";

export const dynamic = "force-dynamic";

export default async function TestSkillPage({
  params,
}: { params: Promise<{ subject: SubjectSlug; skill: string }> }) {
  const { subject: subjectSlug, skill: skillSlug } = await params;

  // (Optional) You had this behaviour in /learn too
  if (subjectSlug === "languages") {
    redirect(`/learn/${subjectSlug}/${skillSlug}`);
  }

  const subject = SUBJECTS.find((s) => s.slug === subjectSlug);
  if (!subject) return notFound();

  const hdrs = await headers();
  const cookieHeader = hdrs.get("cookie") ?? "";
  const ageMatch = cookieHeader.match(/(?:^|;\s*)ss\.age=([^;]*)/);
  const age = ageMatch ? Number(decodeURIComponent(ageMatch[1])) : 10;
  const level = levelForAge(age);

  // Don’t shadow; use skillMeta so names are clear
  const skillMeta =
    getSkill(level, subjectSlug, skillSlug) ??
    getSkill("y6", subjectSlug, skillSlug);
  if (!skillMeta) return notFound();

  return (
    <div className="skill-hub" style={{ "--accent": subject.color } as React.CSSProperties}>
      {/* Single, clean header for test pages */}
      <h1 className="h1">Test — {subject.title} · {skillMeta.title}</h1>
      <p className="sub">
        20 questions covering core and stretch objectives. Instant marking; score at the end.
      </p>

      {/* Hide TestRunner’s internal header to avoid duplicates */}
      <TestRunner
        subject={subject.title}
        subjectSlug={subjectSlug}
        skillSlug={skillSlug}
        skillTitle={skillMeta.title}
        level={level}
        age={age}
        total={20}
        showHeader={false}
      />
    </div>
  );
}
