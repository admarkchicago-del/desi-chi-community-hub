import AdminPageHeader from "@/components/admin/AdminPageHeader";
import JobsActivationPanel from "@/components/admin/JobsActivationPanel";

/**
 * Dedicated staff operating console for launching the Jobs marketplace.
 * Same real-data panel used inside Admin → Jobs, given its own route so
 * activation work has a stable destination.
 */
export default function AdminJobsActivation() {
  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Jobs Activation Center"
        description="Supply health, employer acquisition, trust queues and pilot targets — all from live data."
      />
      <JobsActivationPanel />
    </div>
  );
}
