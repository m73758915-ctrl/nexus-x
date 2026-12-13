import type { Metadata } from "next";
import { SectionPage } from "@/components/sections/section-page";

export const metadata: Metadata = {
  title: "NEXUS AI",
  description: "قسم NEXUS AI في NEXUS X — قيد البناء. الصفحة تعرض ما سيوجد هنا بصراحة، دون محتوى وهمي.",
};

export default function Page() {
  return <SectionPage sectionKey="ai" />;
}
