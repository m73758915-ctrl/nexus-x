import type { Metadata } from "next";
import { Base64Tool } from "@/features/tools/base64/base64-tool";

export const metadata: Metadata = {
  title: "ترميز وفك Base64",
  description: "UTF-8 safe Base64 encoding and decoding, including Arabic and emoji.",
};

export default function Page() {
  return <Base64Tool />;
}
