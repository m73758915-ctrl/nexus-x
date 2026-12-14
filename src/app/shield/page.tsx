import type { Metadata } from "next";
import { SectionHeader } from "@/components/sections/section-header";
import { ShieldWorkspace } from "@/components/shield/shield-workspace";

export const metadata: Metadata = {
  title: "الأمان والخصوصية",
  description:
    "فاحص روابط محلي يشرح شكل الرابط قبل فتحه، وفاحص قوة كلمات المرور — كلاهما يعمل داخل متصفحك بلا خادم.",
};

export default function ShieldPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader section="shield" />
      <ShieldWorkspace />
    </div>
  );
}
