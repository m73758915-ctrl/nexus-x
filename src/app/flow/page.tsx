import type { Metadata } from "next";
import { FlowWorkspace } from "@/components/flow/flow-workspace";

export const metadata: Metadata = {
  title: "الربط الذكي",
  description:
    "اربط خطوات حقيقية فوق بعضها: تنظيف، تحويل حالة، ترميز، فك ترميز وتنسيق JSON — سير عمل يعمل في متصفحك ويُحفظ محلياً.",
};

export default function FlowPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">الربط الذكي</h1>
        <p className="mt-1 text-[12.5px] text-muted">ركّب خطوات فوق بعضها، وشاهد النتيجة تتغيّر أثناء الكتابة.</p>
      </header>
      <FlowWorkspace />
    </div>
  );
}
