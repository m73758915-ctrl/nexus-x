import type { Metadata } from "next";
import { SectionPage } from "@/components/sections/section-page";

export const metadata: Metadata = {
  title: "أدوات المطورين",
  description: "قسم أدوات المطورين في NEXUS X — قيد البناء. الصفحة تعرض ما سيوجد هنا بصراحة، دون محتوى وهمي.",
};

export default function Page() {
  return <SectionPage sectionKey="dev" />;
}
