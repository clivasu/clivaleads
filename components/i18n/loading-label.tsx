"use client";

import { useI18n } from "@/components/i18n/provider";

export function LoadingLabel() {
  return <span className="sr-only">{useI18n().t.shell.loading}</span>;
}
