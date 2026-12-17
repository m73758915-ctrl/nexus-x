import type { Metadata } from "next";
import { ToolsIndex } from "@/components/tools/tools-index";

export const metadata: Metadata = {
  title: "الأدوات",
  description:
    "كل أدوات NEXUS X التي تعمل اليوم: نصوص، JSON، Base64، روابط، نسب مئوية، حاسبة علمية، محوّل وحدات، وفاحص كلمات مرور.",
};

export default function ToolsPage() {
  return <ToolsIndex />;
}
