import { FreeMember } from "../model/freeMember";

export const normaliseEmail = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length > 0 ? email : null;
};

// Free membership goes by email address, so the address has to be proven. A
// Google sign-in proves it. A password sign-up does not, because nothing is
// sent to that address, so anyone could type an exec's email and join free.
const googleVerifiedEmail = (profile: any): string | null => {
  if (!profile || profile.provider !== "google") return null;
  const entry = profile.emails?.[0];
  const verified =
    entry?.verified === true ||
    entry?.verified === "true" ||
    profile._json?.email_verified === true ||
    profile._json?.email_verified === "true";
  return verified ? normaliseEmail(entry?.value) : null;
};

// Whether the signed-in person may join or renew without paying.
export const isFreeMembershipEligible = async (
  profile: any
): Promise<boolean> => {
  const email = googleVerifiedEmail(profile);
  if (!email) return false;
  return !!(await FreeMember.exists({ email }));
};
