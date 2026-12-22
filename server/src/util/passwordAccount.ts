// Everything else on the site identifies a signed-in person by profile.id (for
// Google that is Google's id, stored on members as googleUid). Email-and-password
// accounts reuse the same shape so payments, tickets, the profile page and the
// admin checks keep working unchanged: their id is "pw:" plus the credential id.
export const PASSWORD_ID_PREFIX = "pw:";

export const passwordAccountId = (credentialId: unknown) =>
  `${PASSWORD_ID_PREFIX}${String(credentialId)}`;

export const isPasswordAccountId = (id: unknown): id is string =>
  typeof id === "string" && id.startsWith(PASSWORD_ID_PREFIX);

export const passwordProfile = (credentialId: unknown, email: string) => ({
  id: passwordAccountId(credentialId),
  provider: "password",
  displayName: email.split("@")[0],
  emails: [{ value: email, verified: false }],
  photos: [] as { value: string }[],
});
