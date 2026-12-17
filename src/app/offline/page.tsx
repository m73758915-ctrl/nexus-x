import type { Metadata } from "next";
import { OfflineNotice } from "@/components/providers/offline-notice";

export const metadata: Metadata = {
  title: "بلا اتصال",
  description: "NEXUS X works offline: the tools, your cards, your notes and your timetable.",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 py-16 sm:px-6">
      <OfflineNotice />
    </div>
  );
}
