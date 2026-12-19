let userId: string | null = null;

/** Who the next API or action call is signed in as. Reset after every test. */
export function signInAs(user: { id: string } | null) {
  userId = user?.id ?? null;
}
export const testSession = () => (userId ? { user: { id: userId, role: "BUYER" } } : null);
