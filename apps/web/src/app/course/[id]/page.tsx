import type { Metadata } from "next";
import { CourseDetailClient } from "@/components/course-detail-client";

export const metadata: Metadata = {
  title: "Kursus",
};

export default async function CoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CourseDetailClient courseId={id} />;
}
