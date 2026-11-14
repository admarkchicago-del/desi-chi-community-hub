/** Global Privacy Control / Do Not Track opt-out shared by all first-party analytics. */
export const privacyOptOut = (): boolean => {
  if (typeof window === "undefined") return true;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1";
};
