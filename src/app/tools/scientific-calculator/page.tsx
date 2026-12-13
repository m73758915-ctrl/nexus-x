import type { Metadata } from "next";
import { ScientificCalculatorTool } from "@/features/tools/scientific-calculator/scientific-calculator-tool";

export const metadata: Metadata = {
  title: "الحاسبة العلمية",
  description: "Scientific calculator with trig, logs, roots, powers and factorials.",
};

export default function Page() {
  return <ScientificCalculatorTool />;
}
