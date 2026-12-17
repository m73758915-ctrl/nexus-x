import type { Metadata } from "next";
import { AiChat } from "@/components/ai/ai-chat";
import { AiScope } from "@/components/ai/ai-scope";

export const metadata: Metadata = {
  title: "برو · NEXUS AI",
  description:
    "برو، مساعد NEXUS X النصّي بالعربية والإنجليزية، مع اختيار الموديل أو استخدام التوجيه التلقائي.",
};

export default function AiPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-main sm:text-3xl">
        برو <span className="text-gold" dir="ltr">· NEXUS AI</span>
      </h1>
      <AiChat />
      <AiScope />
    </div>
  );
}
