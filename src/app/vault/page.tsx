import type { Metadata } from "next";
import { VaultWorkspace } from "@/components/vault/vault-workspace";

export const metadata: Metadata = {
  title: "المكتبة الشخصية",
  description:
    "مكتبة ملفات تعمل داخل متصفحك: أضف ملفاتك، صنّفها، ابحث فيها، ونزّلها — بلا رفع إلى أي خادم.",
};

export default function VaultPage() {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-main sm:text-3xl">المكتبة الشخصية</h1>
        <p className="mt-1 text-[12.5px] text-muted">ملفاتك في مكان واحد — على جهازك، بلا رفع ولا حساب.</p>
      </header>
      <VaultWorkspace />
    </div>
  );
}
