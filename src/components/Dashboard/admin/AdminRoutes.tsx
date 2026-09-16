import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminShell } from './AdminShell';
import { AdminOverview } from './AdminOverview';
import { AdminWaitlistDashboard } from '../AdminWaitlistDashboard';
import { AdminVerificationDashboard } from '../AdminVerificationDashboard';
import { AdminPayoutsDashboard } from '../AdminPayoutsDashboard';
import { AdminRevenueDashboard } from './AdminRevenueDashboard';
import { AdminSubscriptionsDashboard } from './AdminSubscriptionsDashboard';
import { AdminUsersDashboard } from './AdminUsersDashboard';
import { AdminEngagementsDashboard } from './AdminEngagementsDashboard';
import { AdminBlueprintReviewDashboard } from './AdminBlueprintReviewDashboard';

export function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<AdminOverview />} />
        <Route path="waitlist" element={<AdminWaitlistDashboard embedded />} />
        <Route path="blueprints" element={<AdminBlueprintReviewDashboard />} />
        <Route path="verification" element={<AdminVerificationDashboard embedded />} />
        <Route path="payouts" element={<AdminPayoutsDashboard embedded />} />
        <Route path="revenue" element={<AdminRevenueDashboard />} />
        <Route path="subscriptions" element={<AdminSubscriptionsDashboard />} />
        <Route path="users" element={<AdminUsersDashboard />} />
        <Route path="engagements" element={<AdminEngagementsDashboard />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
