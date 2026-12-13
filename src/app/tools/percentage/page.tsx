import type { Metadata } from "next";
import { PercentageTool } from "@/features/tools/percentage/percentage-tool";

export const metadata: Metadata = {
  title: "حاسبة النسب المئوية",
  description: "Percentage of a number, ratio, change, increase and decrease.",
};

export default function Page() {
  return <PercentageTool />;
}
