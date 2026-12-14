import type { Metadata } from "next";
import { SectionHeader } from "@/components/sections/section-header";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "المكتبة الشخصية",
  description:
    "مكتبة ملفات تعمل داخل متصفحك: أضف ملفاتك، صنّفها، ابحث فيها، ونزّلها — بلا رفع إلى أي خادم.",
};

export default function VaultPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader section="vault" />
      <VaultWorkspace />
    </div>
  );
}
