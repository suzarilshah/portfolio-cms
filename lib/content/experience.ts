/**
 * Roles used to be stored as `jobs`. Reads both shapes into `work_experience`.
 *
 * Only a missing list falls back: an empty one means the owner deleted every
 * role, and the public page also shows none.
 */
export function migrateRoles<R, T extends { work_experience?: R[]; jobs?: R[] }>({ jobs, ...content }: T) {
  return { ...content, work_experience: content.work_experience ?? jobs ?? [] };
}
