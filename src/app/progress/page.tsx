import type { Metadata } from "next";
import { ProgressBoard } from "@/components/progress/progress-board";

export const metadata: Metadata = {
  title: "تقدّمي",
  description: "مستواك ونقاطك ومعدّلك وبطاقاتك المتقنة ودقائق تركيزك، من بياناتك المحفوظة في هذا المتصفح.",
};

export default function ProgressPage() {
  return <ProgressBoard />;
}
