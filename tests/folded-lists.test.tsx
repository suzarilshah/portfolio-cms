import { existsSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import AwardsSection from '@/app/components/AwardsSection';
import CommunitySection from '@/app/components/CommunitySection';
import Footer from '@/app/components/Footer';

// A crawler that does not run JavaScript cannot press "show all".
describe('folded lists', () => {
  it('keeps every past event in the HTML', () => {
    const pastEvents = Array.from({ length: 9 }, (_, i) => ({ title: `Past event ${i + 1}.`, date: '2024' }));
    const html = renderToStaticMarkup(<CommunitySection content={{ pastEvents }} />);
    for (const event of pastEvents) expect(html).toContain(event.title);
    expect(html).toContain('View 3 More Past Events');
  });

  it('keeps every award in the HTML and hides those past the sixth', () => {
    const items = Array.from({ length: 8 }, (_, i) => ({
      title: `Award ${i + 1}.`,
      issuer: 'Issuer',
      year: '2024',
      description: '',
      icon: 'award',
    }));
    const html = renderToStaticMarkup(<AwardsSection content={{ items }} />);
    for (const award of items) expect(html).toContain(award.title);
    expect(html.match(/ hidden=""/g)).toHaveLength(2);
    expect(html).toContain('View More Recognition');
  });
});

describe('links and details', () => {
  it('put event details in the HTML, and no "undefined" for a missing role', () => {
    const communityEvents = [{ id: 1, title: 'Talk', type: 'upcoming', topic: 'Agents', venue: 'Penang', date: '2026' }];
    const html = renderToStaticMarkup(<CommunitySection content={{ communityEvents }} />);
    expect(html).toContain('Agents · Penang');
    expect(html).not.toContain('undefined');
  });

  it('send footer section links to the home page from other pages', () => {
    const content = { links: [{ label: 'Contact', href: '#contact' }] };
    expect(renderToStaticMarkup(<Footer content={content} sectionBase="/" year={2026} />)).toContain('href="/#contact"');
    expect(renderToStaticMarkup(<Footer content={content} year={2026} />)).toContain('href="#contact"');
  });
});

describe('public pages', () => {
  // A loading file here makes Next send "Loading..." with the page hidden.
  it('have no loading screen at the root of app/', () => {
    expect(existsSync('app/loading.tsx')).toBe(false);
  });
});
