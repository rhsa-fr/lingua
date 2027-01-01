import type { Metadata } from "next";
import { LessonClient } from "@/components/lesson-client";

export const metadata: Metadata = {
  title: "Pelajaran",
};

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LessonClient lessonId={id} />;
}
