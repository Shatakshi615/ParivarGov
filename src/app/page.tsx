"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { AuthScreen } from "@/components/AuthScreen";
import { PrimarySetupFlow } from "@/components/PrimarySetupFlow";
import { DashboardTab } from "@/components/DashboardTab";
import { OnboardTab } from "@/components/OnboardTab";
import { ScanTab } from "@/components/ScanTab";
import { PrepareTab } from "@/components/PrepareTab";
import { TrackTab } from "@/components/TrackTab";
import { DecodeTab } from "@/components/DecodeTab";
import { useFamily } from "@/context/FamilyContext";
import { Loader2 } from "lucide-react";

export default function HomePage() {
  const { authUser, primarySetupComplete, activeTab, hydrated } = useFamily();

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand" />
          <span>Loading ParivarGov…</span>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen />;
  }

  if (!primarySetupComplete) {
    return <PrimarySetupFlow />;
  }

  return (
    <AppShell>
      {activeTab === "dashboard" && <DashboardTab />}
      {activeTab === "onboard" && <OnboardTab />}
      {activeTab === "scan" && <ScanTab />}
      {activeTab === "prepare" && <PrepareTab />}
      {activeTab === "track" && <TrackTab />}
      {activeTab === "decode" && <DecodeTab />}
    </AppShell>
  );
}
