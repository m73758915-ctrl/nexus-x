import type { Metadata } from "next";
import { SectionHeader } from "@/components/sections/section-header";
import { LifeWorkspace } from "@/components/life/life-workspace";

export const metadata: Metadata = {
  title: "الحياة اليومية",
  description:
    "مساحة إنتاجية شخصية داخل NEXUS X: مهام وملاحظات ومؤقت تركيز، تعمل وتُحفظ داخل متصفحك بلا حساب.",
};

export default function LifePage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader section="life" />
      <LifeWorkspace />
    </div>
  );
}
