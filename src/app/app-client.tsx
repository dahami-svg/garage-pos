"use client";

import dynamic from "next/dynamic";

const AppShell = dynamic(() => import("../components/AppShell"), { ssr: false });

export function AppClient() {
  return <AppShell />;
}
