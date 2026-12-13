import type { Metadata } from "next";
import { UrlEncoderTool } from "@/features/tools/url-encoder/url-encoder-tool";

export const metadata: Metadata = {
  title: "ترميز وفك الروابط",
  description: "URL encode and decode with encodeURIComponent or encodeURI.",
};

export default function Page() {
  return <UrlEncoderTool />;
}
