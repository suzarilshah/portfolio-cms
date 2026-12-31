/**
 * The mark of one saved version: the md5 that Postgres gives for the saved
 * content. An editor gets it with the content and sends it back with a save.
 * The server refuses the save when the mark is not the current one, because
 * another tab or window saved in the time between. Without the mark, the older
 * copy went over the newer one and nothing told the owner.
 */
export const isRevision = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);

/** The body of the 409 answer. The route adds the current mark as `revision`. */
export const CONFLICT = {
  error: 'Another tab or window saved this after you opened it here.',
  code: 'conflict',
} as const;
