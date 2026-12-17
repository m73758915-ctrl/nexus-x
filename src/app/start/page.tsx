import type { Metadata } from "next";
import { StartIndex } from "@/components/start/start-index";

export const metadata: Metadata = {
  title: "الأقسام",
  description: "أقسام NEXUS X كصفوف قابلة للفتح: كل قسم وما يحتويه، بلا ازدحام.",
};

export default function StartPage() {
  return <StartIndex />;
}
