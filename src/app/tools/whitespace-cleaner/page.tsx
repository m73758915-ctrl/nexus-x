import type { Metadata } from "next";
import { WhitespaceCleanerTool } from "@/features/tools/whitespace-cleaner/whitespace-cleaner-tool";

export const metadata: Metadata = {
  title: "منظّف المسافات",
  description: "Remove extra spaces, blank lines and invisible characters.",
};

export default function Page() {
  return <WhitespaceCleanerTool />;
}
