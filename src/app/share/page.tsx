import type { Metadata } from "next";
import { ShareView } from "@/components/share/share-view";

export const metadata: Metadata = {
  title: "مشاركة",
  description: "صفحة قراءة فقط لما شاركه أحدهم من NEXUS X: بطاقات مراجعة أو ملاحظة، داخل الرابط نفسه بلا حساب.",
  robots: { index: false, follow: false },
};

export default function SharePage() {
  return (
    <div className="mx-auto w-full max-w-[860px] px-4 py-8 sm:px-6 lg:px-8">
      <ShareView />
    </div>
  );
}
