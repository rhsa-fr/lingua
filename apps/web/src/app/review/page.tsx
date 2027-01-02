import type { Metadata } from "next";
import { ReviewClient } from "@/components/review-client";

export const metadata: Metadata = {
  title: "Ulangi kosakata",
};

export default function ReviewPage() {
  return <ReviewClient />;
}
