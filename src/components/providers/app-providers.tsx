"use client";

import { ThemeProvider } from "./theme-provider";
import { I18nProvider } from "./i18n-provider";
import { MotionProvider } from "./motion-provider";
import { AccountProvider } from "@/lib/account/auth-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <MotionProvider>
        <I18nProvider>
          <AccountProvider>{children}</AccountProvider>
        </I18nProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}
