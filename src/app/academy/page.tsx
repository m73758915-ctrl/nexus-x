import type { Metadata } from "next";
import { SectionHeader } from "@/components/sections/section-header";
import { AcademyWorkspace } from "@/components/academy/academy-workspace";

export const metadata: Metadata = {
  title: "الأكاديمية",
  description:
    "بطاقات تعليمية حقيقية من مادتك: الصق أسطرك واحصل على بطاقات مراجعة، مع تتبّع ما أتقنته — كل ذلك داخل متصفحك.",
};

export default function AcademyPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader section="academy" />
      <AcademyWorkspace />
    </div>
  );
}
