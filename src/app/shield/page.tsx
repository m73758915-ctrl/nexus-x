import type { Metadata } from "next";
import { ShieldWorkspace } from "@/components/shield/shield-workspace";

export const metadata: Metadata = {
  title: "الأمان والخصوصية",
  description:
    "فاحص روابط محلي يشرح شكل الرابط قبل فتحه، وفاحص قوة كلمات المرور — كلاهما يعمل داخل متصفحك بلا خادم.",
};

export default function ShieldPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">الأمان والخصوصية</h1>
        <p className="mt-1 text-[12.5px] text-muted">أدوات تحمي قبل ما تضغط — كلها محلية.</p>
      </header>
      <ShieldWorkspace />
    </div>
  );
}
