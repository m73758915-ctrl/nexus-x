import type { Metadata } from "next";
import { PasswordStrengthTool } from "@/features/tools/password-strength/password-strength-tool";

export const metadata: Metadata = {
  title: "فاحص قوة كلمة المرور",
  description: "Local password strength analysis that never leaves your browser.",
};

export default function Page() {
  return <PasswordStrengthTool />;
}
