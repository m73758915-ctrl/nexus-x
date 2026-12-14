import type { Metadata } from "next";
import { SectionHeader } from "@/components/sections/section-header";
import { FlowWorkspace } from "@/components/flow/flow-workspace";

export const metadata: Metadata = {
  title: "الربط الذكي",
  description:
    "اربط خطوات حقيقية فوق بعضها: تنظيف، تحويل حالة، ترميز، فك ترميز وتنسيق JSON — سير عمل يعمل في متصفحك ويُحفظ محلياً.",
};

export default function FlowPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader section="flow" />
      <FlowWorkspace />
    </div>
  );
}
