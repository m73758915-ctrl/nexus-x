import type { Metadata } from "next";
import { AdminDashboard } from "@/components/account/admin-dashboard";

export const metadata: Metadata = {
  title: "لوحة الإدارة",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="mx-auto w-full max-w-[1000px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <AdminDashboard />
    </div>
  );
}
