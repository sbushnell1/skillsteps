// app/test/page.tsx
import Link from "next/link";
import { SUBJECTS } from "@/data/subjects";
import type { ComponentType } from "react";
import {
  Calculator, BookOpen, FlaskConical, Landmark, Globe, MessageCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";

const ICONS: Record<string, ComponentType<{ className?: string }>> = {
  maths: Calculator,
  english: BookOpen,
  science: FlaskConical,
  history: Landmark,
  geography: Globe,
  languages: MessageCircle,
};

export default function TestLanding() {
  return (
    <div className="skill-hub">
      <h1 className="h1">Choose a subject to test</h1>
      <p className="sub">Timed, mixed-difficulty quizzes. Instant marking; score at the end.</p>

      <div className="tile-grid">
        {SUBJECTS.map((s) => {
          const Icon = ICONS[s.slug] ?? Globe;
          return (
            <Link
              key={s.slug}
              href={`/test/${s.slug}`}
              className="tile"
              style={{ borderColor: s.color }}
            >
              <div className="tile-title" style={{ textTransform: "capitalize" }}>
                {s.title}
              </div>
              <Icon className="tile-icon" />
              <div className="tile-sub">Start a {s.title} test</div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
