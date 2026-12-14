import type { Metadata } from "next";
import { AcademyWorkspace } from "@/components/academy/academy-workspace";

export const metadata: Metadata = {
  title: "الأكاديمية",
  description:
    "بطاقات تعليمية حقيقية من مادتك: الصق أسطرك واحصل على بطاقات مراجعة، مع تتبّع ما أتقنته — كل ذلك داخل متصفحك.",
};

export default function AcademyPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">الأكاديمية</h1>
        <p className="mt-1 text-[12.5px] text-muted">حوّل مادتك إلى بطاقات مراجعة، وذاكرها واحدة واحدة.</p>
      </header>
      <AcademyWorkspace />
    </div>
  );
}
