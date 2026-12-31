/**
 * Puts the address of an uploaded file into the Settings form and saves the
 * form.
 *
 * An upload takes seconds, and the form can change in that time: the owner
 * types in another field, or loads the saved settings after a refused save. So
 * `current` is read after the upload ends, not before. The upload once kept
 * the settings from the moment it started. Typed text was lost, and after
 * "Load saved settings" the old form was saved with the mark of the loaded
 * settings, so it replaced the newer settings with no question.
 */
export async function uploadIntoSettings<T extends object>({
  upload,
  field,
  current,
  apply,
  save,
}: {
  upload: () => Promise<{ url?: string }>;
  field: string;
  /** The settings that are in the form at the time of the call. */
  current: () => T;
  apply: (next: T) => void;
  save: (next: T) => Promise<void>;
}): Promise<void> {
  const stored = await upload();
  if (!stored.url) return;
  const next = { ...current(), [field]: stored.url };
  apply(next);
  await save(next);
}
