export const accountDataTables = ["expenses", "income", "budgets"] as const;

export type AccountDeletionOperations = {
  deleteRows: (table: (typeof accountDataTables)[number], ownerId: string) => Promise<{ error: unknown | null }>;
  deleteProfile: (ownerId: string) => Promise<{ error: unknown | null }>;
  deleteAuthUser: (ownerId: string) => Promise<{ error: unknown | null }>;
};

/** Return success only after all owned data, the profile, and the auth user are deleted. */
export async function deleteAccountData(ownerId: string, operations: AccountDeletionOperations): Promise<boolean> {
  try {
    for (const table of accountDataTables) {
      const { error } = await operations.deleteRows(table, ownerId);
      if (error) return false;
    }
    const profile = await operations.deleteProfile(ownerId);
    if (profile.error) return false;
    const authUser = await operations.deleteAuthUser(ownerId);
    return !authUser.error;
  } catch {
    return false;
  }
}