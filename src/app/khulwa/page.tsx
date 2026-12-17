import type { Metadata } from "next";
import { KhulwaRoom } from "@/components/khulwa/khulwa-room";

export const metadata: Metadata = {
  title: "الخلوة",
  description:
    "غرفة دراسة داخل NEXUS X: مؤقت يجمع نقاطاً، صوت خلفية هادئ، وملخصاتك وامتحاناتك محفوظة على السيرفر.",
};

export default function KhulwaPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <KhulwaRoom />
    </div>
  );
}
