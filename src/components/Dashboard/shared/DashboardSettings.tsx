import React from "react";
import { useAuth } from "../../../hooks/useAuth";
import { AccountSettings } from "../AccountSettings";
import { PageHeader } from "../shell/ui";

export function DashboardSettings() {
  const { profile } = useAuth();
  return (
    <div>
      <PageHeader
        title="Settings"
        description="Export your data or permanently delete your HIDI account."
      />
      <AccountSettings userProfile={profile} />
    </div>
  );
}
