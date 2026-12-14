"use client";

import { ThemeProvider } from "./theme-provider";
import { I18nProvider } from "./i18n-provider";
import { MotionProvider } from "./motion-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <MotionProvider>
        <I18nProvider>{children}</I18nProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}
