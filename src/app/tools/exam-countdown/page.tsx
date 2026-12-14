import type { Metadata } from "next";
import { ExamCountdownTool } from "@/features/tools/exam-countdown/exam-countdown-tool";

export const metadata: Metadata = {
  title: "عدّاد الاختبارات",
  description: "Live countdown to your exams and deadlines, saved in your browser and working offline.",
};

export default function Page() {
  return <ExamCountdownTool />;
}
