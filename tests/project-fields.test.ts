import { describe, expect, it } from 'vitest';
import { SecurityValidator } from '@/lib/security/validation';

const project = (data: Record<string, unknown>) => SecurityValidator.validateProjectInput(data);

describe('project fields', () => {
  // The editor sends '' for a field the owner emptied. The validator once
  // skipped every falsy value, so the old text stayed on the live page.
  it('clears a text field that the owner emptied', () => {
    const { isValid, sanitized } = project({ id: 3, tagline: '', challenge: '   ', solution: null, category: '', year: '' });
    expect(isValid).toBe(true);
    expect(sanitized).toEqual({ id: 3, tagline: null, challenge: null, solution: null, category: null, year: null });
  });

  it('clears a link that the owner emptied', () => {
    const { sanitized } = project({ id: 3, link: '', project_url: '', thumbnail_url: null, snapshot_url: ' ' });
    expect(sanitized).toEqual({ id: 3, link: null, project_url: null, thumbnail_url: null, snapshot_url: null });
  });

  it('does not touch a field that was not sent', () => {
    expect(project({ id: 3, tagline: 'New' }).sanitized).toEqual({ id: 3, tagline: 'New' });
  });

  it('does not clear the title: a project must have one', () => {
    expect(project({ id: 3, title: '' }).sanitized).toEqual({ id: 3 });
  });

  it('keeps an empty list of technologies as an empty list', () => {
    expect(project({ id: 3, technologies: [] }).sanitized).toEqual({ id: 3, technologies: [] });
  });

  it('still refuses a link that is not http or https', () => {
    expect(project({ id: 3, link: 'javascript:alert(1)' }).isValid).toBe(false);
  });
});
