import type { Metadata } from "next";
import { DevWorkspace } from "@/components/dev/dev-workspace";

export const metadata: Metadata = {
  title: "أدوات المطورين",
  description:
    "مختبر برمجي داخل NEXUS X: شغّل JavaScript في إطار معزول، اكتب HTML/CSS وشاهد النتيجة، واختبر التعبيرات النمطية.",
};

export default function DevPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">أدوات المطورين</h1>
        <p className="mt-1 text-[12.5px] text-muted">اكتب، شغّل، وشاهد — كله داخل متصفحك وبمعزل عن الموقع.</p>
      </header>
      <DevWorkspace />
    </div>
  );
}
