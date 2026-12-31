import { describe, expect, it, vi } from 'vitest';
import { uploadIntoSettings } from '@/app/admin/settings/upload-save';

/**
 * An upload in Settings takes seconds, and the form can change in that time.
 * The upload once kept the settings from the moment it started. Text typed
 * during the upload was lost. After "Load saved settings" during the upload,
 * the old form was saved with the mark of the loaded settings, so it replaced
 * the newer settings with no question.
 */

const STORED = 'https://store.example/settings/logo.png';

/** A form whose settings can change, and an upload that ends when the test says so. */
function form(start: Record<string, unknown>) {
  let settings = start;
  let end!: (stored: { url?: string }) => void;
  let fail!: (error: Error) => void;
  const upload = vi.fn(
    () =>
      new Promise<{ url?: string }>((resolve, reject) => {
        end = resolve;
        fail = reject;
      })
  );
  const current = vi.fn(() => settings);
  const apply = vi.fn((next: Record<string, unknown>) => {
    settings = next;
  });
  const save = vi.fn(async () => {});
  const run = () => uploadIntoSettings({ upload, field: 'logo_url', current, apply, save });
  return {
    run,
    upload,
    current,
    apply,
    save,
    change: (next: Record<string, unknown>) => {
      settings = next;
    },
    end: (stored: { url?: string }) => end(stored),
    fail: (error: Error) => fail(error),
  };
}

describe('an upload in Settings', () => {
  it('puts the address of the file into the form and saves the form', async () => {
    const f = form({ seo_title: 'Title', logo_url: '' });
    const done = f.run();
    f.end({ url: STORED });
    await done;

    const saved = { seo_title: 'Title', logo_url: STORED };
    expect(f.apply).toHaveBeenCalledWith(saved);
    expect(f.save).toHaveBeenCalledWith(saved);
  });

  it('keeps the text that the owner typed during the upload', async () => {
    const f = form({ seo_title: 'Title', logo_url: '' });
    const done = f.run();
    f.change({ seo_title: 'Typed during the upload', logo_url: '' });
    f.end({ url: STORED });
    await done;

    expect(f.save).toHaveBeenCalledWith({ seo_title: 'Typed during the upload', logo_url: STORED });
  });

  it('saves the loaded settings, not the old form, after a reload during the upload', async () => {
    const f = form({ seo_title: 'My old title', logo_url: '' });
    const done = f.run();
    f.change({ seo_title: 'Other tab title', logo_url: '', seo_description: 'From the other tab' });
    f.end({ url: STORED });
    await done;

    expect(f.save).toHaveBeenCalledOnce();
    expect(f.save).toHaveBeenCalledWith({
      seo_title: 'Other tab title',
      seo_description: 'From the other tab',
      logo_url: STORED,
    });
  });

  it('does not read the form before the upload ends', async () => {
    const f = form({ logo_url: '' });
    const done = f.run();
    await Promise.resolve();
    expect(f.upload).toHaveBeenCalledOnce();
    expect(f.current).not.toHaveBeenCalled();
    f.end({ url: STORED });
    await done;
    expect(f.current).toHaveBeenCalledOnce();
  });

  it('changes nothing and saves nothing when the store gives no address', async () => {
    const f = form({ logo_url: 'https://store.example/old.png' });
    const done = f.run();
    f.end({});
    await done;
    expect(f.apply).not.toHaveBeenCalled();
    expect(f.save).not.toHaveBeenCalled();
  });

  it('changes nothing and saves nothing when the upload fails, and gives the error', async () => {
    const f = form({ logo_url: '' });
    const done = f.run();
    f.fail(new Error('File must be between 1 byte and 15MB'));
    await expect(done).rejects.toThrow('File must be between');
    expect(f.apply).not.toHaveBeenCalled();
    expect(f.save).not.toHaveBeenCalled();
  });
});
