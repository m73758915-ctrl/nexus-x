import type { Metadata } from "next";
import { CaseConverterTool } from "@/features/tools/case-converter/case-converter-tool";

export const metadata: Metadata = {
  title: "محوّل حالة الأحرف",
  description: "Convert text case: UPPER, lower, Title, camelCase, snake_case and more.",
};

export default function Page() {
  return <CaseConverterTool />;
}
