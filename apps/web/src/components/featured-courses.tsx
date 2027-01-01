"use client";

import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { CourseCard } from "@/components/course-card";
import { useSession } from "@/components/session-provider";
import {
  CourseGridSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/states";
import { courses, describeError, languages } from "@/lib/api";
import type { CourseView, LanguageView } from "@/lib/types";

interface FeaturedState {
  key: string;
  languages: LanguageView[];
  courses: CourseView[];
  error?: string;
}

export function FeaturedCourses() {
  const { accessToken, ready } = useSession();
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<FeaturedState | null>(null);

  const requestKey = `${ready ? "ready" : "idle"}:${accessToken ?? "guest"}:${reloadKey}`;

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;

    Promise.all([languages(), courses(null, accessToken)]).then(
      ([languagePage, coursePage]) => {
        if (cancelled) return;
        setState({
          key: requestKey,
          languages: languagePage.items,
          courses: coursePage.items,
        });
      },
      (caught) => {
        if (cancelled) return;
        setState({
          key: requestKey,
          languages: [],
          courses: [],
          error: describeError(caught),
        });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [ready, accessToken, requestKey]);

  const current = state?.key === requestKey ? state : null;

  if (!ready || !current) {
    return <CourseGridSkeleton count={2} />;
  }

  if (current.error) {
    return (
      <ErrorState
        message={current.error}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  if (current.courses.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Belum ada kursus terbit"
        description="Kursus akan muncul di sini setelah melalui proses editorial."
      />
    );
  }

  const languageById = new Map(
    current.languages.map((language) => [language.id, language]),
  );
  const visible = current.courses.slice(0, 3);

  return (
    <div
      className={
        visible.length >= 3
          ? "grid gap-6 md:grid-cols-2 lg:grid-cols-3"
          : "grid gap-6 md:grid-cols-2"
      }
    >
      {visible.map((course, index) => {
        const language = languageById.get(course.language_id);
        return (
          <CourseCard
            key={course.id}
            course={course}
            languageCode={language?.code}
            languageName={language ? `Bahasa ${language.name_en}` : undefined}
            className="animate-rise"
            style={{ animationDelay: `${index * 90}ms` }}
          />
        );
      })}
    </div>
  );
}
