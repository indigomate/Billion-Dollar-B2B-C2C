import React from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "../shell/ui";
import { ApplicationsList } from "./jobs/ApplicationsList";

export function SeekerJobTracker() {
  return (
    <div>
      <PageHeader
        title="Job tracker"
        description="Saved roles and applications. Update status when you interview or get an offer so HIDI stays honest."
        actions={
          <Link
            to="/dashboard/opportunities"
            className="px-4 py-2.5 rounded-xl border border-[var(--hidi-border)] text-sm font-semibold"
          >
            Browse jobs
          </Link>
        }
      />
      <ApplicationsList />
    </div>
  );
}
