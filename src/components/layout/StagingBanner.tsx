// STAGING-ONLY indicator. Do not promote.
import { isStagingCopy } from "@/lib/staging/environment";

const StagingBanner = () =>
  isStagingCopy() ? (
    <div role="status" className="sticky top-0 z-[100] bg-destructive px-3 py-1 text-center text-xs font-semibold text-destructive-foreground">
      Isolated security staging — synthetic data only, not the live site
    </div>
  ) : null;

export default StagingBanner;
