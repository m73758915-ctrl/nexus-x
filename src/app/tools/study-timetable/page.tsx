import type { Metadata } from "next";
import { StudyTimetableTool } from "@/features/tools/study-timetable/study-timetable-tool";

export const metadata: Metadata = {
  title: "جدول المذاكرة الأسبوعي",
  description: "A weekly study timetable with today highlighted, overlap warnings and a weekly total.",
};

export default function Page() {
  return <StudyTimetableTool />;
}
