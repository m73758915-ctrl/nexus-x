import type { Metadata } from "next";
import { JsonFormatterTool } from "@/features/tools/json-formatter/json-formatter-tool";

export const metadata: Metadata = {
  title: "منسّق ومحقّق JSON",
  description: "Format, validate, sort and minify JSON with exact error positions.",
};

export default function Page() {
  return <JsonFormatterTool />;
}
