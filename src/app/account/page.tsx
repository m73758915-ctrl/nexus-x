import type { Metadata } from "next";
import { AccountPanel } from "@/components/account/account-panel";
import { DataPanel } from "@/components/account/data-panel";

export const metadata: Metadata = {
  title: "الحساب",
  description: "حساب واحد يحفظ تقدّمك: نقاطك ومستواك وسلسلة أيامك وبطاقاتك وامتحاناتك وأدواتك، على كل جهاز تدخل منه.",
};

export default function AccountPage() {
  return (
    <div className="mx-auto w-full max-w-[640px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <AccountPanel />
      <DataPanel />
    </div>
  );
}
