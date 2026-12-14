import type { Metadata } from "next";
import { LifeWorkspace } from "@/components/life/life-workspace";

export const metadata: Metadata = {
  title: "الحياة اليومية",
  description:
    "مساحة إنتاجية شخصية داخل NEXUS X: مهام وملاحظات ومؤقت تركيز، تعمل وتُحفظ داخل متصفحك بلا حساب.",
};

export default function LifePage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">الحياة اليومية</h1>
        <p className="mt-1 text-[12.5px] text-muted">مهام، ملاحظات، ومؤقت تركيز — تعمل الآن وتحفظ نفسها.</p>
      </header>
      <LifeWorkspace />
    </div>
  );
}
