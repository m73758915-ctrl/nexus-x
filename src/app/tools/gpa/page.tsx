import type { Metadata } from "next";
import { GpaTool } from "@/features/tools/gpa/gpa-tool";

export const metadata: Metadata = {
  title: "حاسبة المعدل التراكمي",
  description: "Calculate a credit-weighted GPA on a 4.0, 5.0 or 100-point scale, with editable grade values.",
};

export default function Page() {
  return <GpaTool />;
}
