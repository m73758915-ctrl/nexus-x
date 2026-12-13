import type { Metadata } from "next";
import { SectionPage } from "@/components/sections/section-page";

export const metadata: Metadata = {
  title: "الحياة اليومية",
  description: "قسم الحياة اليومية في NEXUS X — قيد البناء. الصفحة تعرض ما سيوجد هنا بصراحة، دون محتوى وهمي.",
};

export default function Page() {
  return <SectionPage sectionKey="life" />;
}
