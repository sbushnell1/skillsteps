// app/test/[subject]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { SUBJECTS } from "@/data/subjects";
import { getSkills, type SubjectSlug } from "@/data/curriculum";
import { levelForAge } from "@/data/ages";

export const dynamic = "force-dynamic";

export default async function LearnSubjectPage({
  params,
}: { params: Promise<{ subject: SubjectSlug }> }) {
  const { subject } = await params;

  const subj = SUBJECTS.find(s => s.slug === subject);
  if (!subj) return notFound();

  const hdrs = await headers();
  const cookieHeader = hdrs.get("cookie") ?? "";
  const m = cookieHeader.match(/(?:^|;\s*)ss\.age=([^;]*)/);
  const age = m ? Number(decodeURIComponent(m[1])) : 10;
  const level = levelForAge(age);

  const skills = getSkills(level, subject) ?? [];

  return (
    <div className="skill-hub" style={{ "--accent": subj.color } as React.CSSProperties}>
      <h1 className="h1" style={{ textTransform: "capitalize" }}>{subj.title}</h1>
      <p className="sub">Pick a topic to explore or practise.</p>

      <div className="skill-grid">
        {skills.map(sk => (
          <Link
            key={sk.slug}
            href={`/learn/${subject}/${sk.slug}`}
            className="skill-card"
            style={{ background: subj.color }}
          >
            <div className="skill-inner">
              <div className="skill-label">{sk.title}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
