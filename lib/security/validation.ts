import { ABOUT_BENEFIT_LIMITS, RESUME_PICKS, RESUME_SUMMARY_MAX, RESUME_TARGET_LIMITS, interestIcon } from '@/lib/content/about';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  sanitized?: any;
}

export class SecurityValidator {
  /**
   * Plain text from a CMS field: HTML tags and control characters removed.
   *
   * React, the JSON-LD serializer and the agent files escape what they print,
   * so this is not the defence against script injection. It keeps pasted
   * markup out of a text field, and it must not change ordinary text. It once
   * removed everything between "<" and ">", every "javascript:" and every
   * "on...=": "latency <200 ms and uptime >99.9%" lost its middle, and
   * "configuration = strict" became "c strict". The save said "Published".
   *
   * Left out on purpose: address, data, map, menu, output, search, slot, time.
   * People write them as placeholders ("ping <address>"), and a tag that stays
   * only shows as text.
   */
  private static readonly HTML_TAG = new RegExp(
    '</?(?:a|abbr|acronym|applet|area|article|aside|audio|b|base|bdi|bdo|big|blockquote|body|br|' +
      'canvas|caption|center|cite|code|col|colgroup|datalist|dd|del|details|dfn|dialog|div|dl|dt|' +
      'em|fieldset|figcaption|figure|font|footer|frame|frameset|h[1-6]|head|header|hgroup|hr|html|' +
      'i|img|ins|kbd|label|legend|li|link|main|mark|marquee|math|meta|meter|nav|nobr|noframes|' +
      'noscript|ol|optgroup|option|p|param|picture|pre|progress|q|rp|rt|ruby|s|samp|section|' +
      'select|small|source|span|strike|strong|sub|summary|sup|svg|table|tbody|td|template|tfoot|' +
      'th|thead|title|tr|track|tt|u|ul|var|video|wbr)(?![a-zA-Z0-9-])[^<>]*>',
    'gi'
  );

  static sanitizeHtml(input: string): string {
    return input
      .replace(/<(script|style)\b[^<]*(?:(?!<\/\1>)<[^<]*)*<\/\1>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      // An element that can load or run something goes even without its ">".
      .replace(/<\/?(?:script|style|iframe|object|embed|form|input|textarea|button)\b[^<>]*>?/gi, '')
      // Any other HTML tag, by name. "<200", "a < b" and "Promise<T>" are not tags.
      .replace(SecurityValidator.HTML_TAG, '')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
      .trim();
  }

  // SQL Injection Protection: Validate identifiers
  static validateIdentifier(input: string): boolean {
    // Only allow alphanumeric, underscores, and hyphens
    return /^[a-zA-Z0-9_-]+$/.test(input);
  }

  /**
   * True only for an absolute http(s) URL.
   *
   * Anything the CMS stores can end up in an `href`, and `javascript:` in an
   * href is script execution with the page's own origin. An allowlist of two
   * protocols is the only safe shape here — a blocklist of "bad" schemes
   * misses `data:`, `vbscript:`, and whatever comes next.
   */
  static isSafeHttpUrl(value: unknown): boolean {
    if (typeof value !== 'string' || value.trim() === '') return false;
    try {
      const { protocol } = new URL(value.trim());
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }

  /** A longer URL is refused. Cutting it could turn a valid link into a broken one. */
  static readonly MAX_URL_LENGTH = 500;

  /** A same-page fragment or an absolute http(s) URL: all that a CMS link may be. */
  static isLinkHref(value: string): boolean {
    return /^#[\w-]{1,60}$/.test(value) || this.isSafeHttpUrl(value);
  }

  /**
   * A text over its limit is an error, never a cut. The editor shows what it
   * sent, so a cut text looks saved until the next load, and the live page
   * shows less than the owner wrote. The count is of the text with no spaces at
   * its ends.
   *
   * A text over its limit is not cleaned. The save is refused, so nothing reads
   * the result, and the cleaner is slow on a very long text: its time grows
   * with the square of the length (128 KB took 3.6 seconds).
   */
  private static limitedText(errors: string[], name: string, value: unknown, max: number): string {
    const text = String(value).trim();
    if (text.length > max) {
      errors.push(`${name} must have max ${max} characters (now ${text.length})`);
      return '';
    }
    return this.sanitizeHtml(text);
  }

  /** The text fields of one item of a list. `[field, limit, name in an error]`. */
  private static limitedFields(
    errors: string[],
    name: string,
    item: any,
    fields: readonly (readonly [field: string, max: number, label?: string])[]
  ): any {
    const out: any = {};
    for (const [field, max, label] of fields) {
      if (item?.[field]) out[field] = this.limitedText(errors, `${name}, ${label ?? field}`, item[field], max);
    }
    return out;
  }

  /** A list over its limit is an error too: the items after the limit were once removed with no word. */
  private static limitedList<T>(errors: string[], name: string, items: T[], most: number): T[] {
    if (items.length > most) errors.push(`${name}: max ${most} (now ${items.length})`);
    return items;
  }

  /**
   * A list of short texts: tags, skills, phrases. An entry of spaces alone is
   * left out. An entry over the limit is an error; it was once removed. The
   * error shows the start of the entry, so the owner can find it in the list.
   */
  private static limitedWords(errors: string[], name: string, value: unknown[], each: number, most: number): string[] {
    const items = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    this.limitedList(errors, name, items, most);
    const kept: string[] = [];
    for (const item of items) {
      if (item.length > each) {
        errors.push(`${name}: "${item.slice(0, 30)}…" must have max ${each} characters (now ${item.length})`);
      } else {
        kept.push(this.sanitizeHtml(item));
      }
    }
    return kept.filter(Boolean);
  }

  /** An absolute http(s) address in its standard form, or nothing. */
  private static httpLink(value: unknown): string | undefined {
    try {
      const url = new URL(String(value));
      return ['http:', 'https:'].includes(url.protocol) ? url.toString() : undefined;
    } catch {
      return undefined;
    }
  }

  /** Optional project columns. The title is not here: a project must have one. */
  static readonly CLEARABLE_PROJECT_FIELDS = [
    'tagline',
    'challenge',
    'solution',
    'category',
    'year',
    'link',
    'project_url',
    'thumbnail_url',
    'snapshot_url',
  ] as const;

  // Input validation for project data
  static validateProjectInput(input: any): ValidationResult {
    const errors: string[] = [];
    const sanitized: any = {};

    // Spaces alone are an empty field, for the checks below and for the clear.
    const data: any = { ...input };
    for (const key of SecurityValidator.CLEARABLE_PROJECT_FIELDS) {
      if (typeof data[key] === 'string' && data[key].trim() === '') data[key] = '';
    }

    // Title validation
    if (data.title) {
      if (typeof data.title !== 'string' || data.title.length > 200) {
        errors.push('Title must be a string with max 200 characters');
      } else {
        sanitized.title = this.sanitizeHtml(data.title.trim());
      }
    }

    // Tagline validation
    if (data.tagline) {
      if (typeof data.tagline !== 'string' || data.tagline.length > 500) {
        errors.push('Tagline must be a string with max 500 characters');
      } else {
        sanitized.tagline = this.sanitizeHtml(data.tagline.trim());
      }
    }

    // Challenge validation
    if (data.challenge) {
      if (typeof data.challenge !== 'string' || data.challenge.length > 2000) {
        errors.push('Challenge must be a string with max 2000 characters');
      } else {
        sanitized.challenge = this.sanitizeHtml(data.challenge.trim());
      }
    }

    // Solution validation
    if (data.solution) {
      if (typeof data.solution !== 'string' || data.solution.length > 2000) {
        errors.push('Solution must be a string with max 2000 characters');
      } else {
        sanitized.solution = this.sanitizeHtml(data.solution.trim());
      }
    }

    // Impact validation (array of { metric, value })
    if (data.impact !== undefined) {
      if (!Array.isArray(data.impact)) {
        errors.push('Impact must be an array');
      } else {
        // A row with no metric or no value is not complete, and is left out.
        const rows = data.impact
          .map((item: any, index: number) => ({
            metric: this.limitedText(errors, `Impact ${index + 1}, metric`, typeof item?.metric === 'string' ? item.metric : '', 80),
            value: this.limitedText(errors, `Impact ${index + 1}, value`, typeof item?.value === 'string' ? item.value : '', 80),
          }))
          .filter((item: any) => item.metric.length > 0 && item.value.length > 0);
        sanitized.impact = this.limitedList(errors, 'Impact', rows, 10);
      }
    }

    // Technologies validation (array of strings)
    if (data.technologies) {
      if (!Array.isArray(data.technologies)) {
        errors.push('Technologies must be an array');
      } else {
        sanitized.technologies = this.limitedWords(errors, 'Technologies', data.technologies, 100, 20);
      }
    }

    // Category validation (free-text, stored as TEXT in DB)
    if (data.category) {
      if (typeof data.category !== 'string' || data.category.length > 120) {
        errors.push('Category must be a string with max 120 characters');
      } else {
        sanitized.category = this.sanitizeHtml(data.category.trim());
      }
    }

    // Icon name validation
    if (data.icon_name) {
      if (!this.validateIdentifier(data.icon_name) || data.icon_name.length > 50) {
        errors.push('Invalid icon name');
      } else {
        sanitized.icon_name = data.icon_name;
      }
    }

    // Year validation (free-text like "2024-2025", stored as TEXT in DB)
    if (data.year) {
      if (typeof data.year !== 'string' || data.year.length > 50) {
        errors.push('Year must be a string with max 50 characters');
      } else {
        sanitized.year = this.sanitizeHtml(data.year.trim());
      }
    }

    // Link validation
    if (data.link) {
      try {
        const url = new URL(data.link);
        if (!['http:', 'https:'].includes(url.protocol)) {
          errors.push('Link must be a valid HTTP or HTTPS URL');
        } else {
          sanitized.link = url.toString();
        }
      } catch {
        errors.push('Invalid link format');
      }
    }

    // Project URL validation
    if (data.project_url) {
      if (typeof data.project_url !== 'string' || data.project_url.length > 500) {
        errors.push('Project URL must be a string with max 500 characters');
      } else {
        try {
          const url = new URL(data.project_url);
          if (!['http:', 'https:'].includes(url.protocol)) {
            errors.push('Project URL must be a valid HTTP or HTTPS URL');
          } else {
            sanitized.project_url = url.toString();
          }
        } catch {
          errors.push('Invalid project URL format');
        }
      }
    }

    // Thumbnail URL validation
    if (data.thumbnail_url) {
      if (typeof data.thumbnail_url !== 'string' || data.thumbnail_url.length > 1000) {
        errors.push('Thumbnail URL must be a string with max 1000 characters');
      } else {
        try {
          const url = new URL(data.thumbnail_url);
          if (!['http:', 'https:'].includes(url.protocol)) {
            errors.push('Thumbnail URL must be a valid HTTP or HTTPS URL');
          } else {
            sanitized.thumbnail_url = url.toString();
          }
        } catch {
          errors.push('Invalid thumbnail URL format');
        }
      }
    }

    // Snapshot URL validation
    if (data.snapshot_url) {
      if (typeof data.snapshot_url !== 'string' || data.snapshot_url.length > 1000) {
        errors.push('Snapshot URL must be a string with max 1000 characters');
      } else {
        try {
          const url = new URL(data.snapshot_url);
          if (!['http:', 'https:'].includes(url.protocol)) {
            errors.push('Snapshot URL must be a valid HTTP or HTTPS URL');
          } else {
            sanitized.snapshot_url = url.toString();
          }
        } catch {
          errors.push('Invalid snapshot URL format');
        }
      }
    }

    // Has snapshot validation
    if (data.has_snapshot !== undefined) {
      sanitized.has_snapshot = Boolean(data.has_snapshot);
    }

    // A field that was sent empty is a field the owner emptied. Null, not a
    // skip: a skipped field keeps its old text on the live page.
    for (const key of SecurityValidator.CLEARABLE_PROJECT_FIELDS) {
      if (!(key in data)) continue;
      // The second test covers text that was only markup, and is empty now.
      if (data[key] === null || data[key] === '' || sanitized[key] === '') sanitized[key] = null;
    }

    // ID validation for updates
    if (data.id) {
      const id = parseInt(data.id);
      if (isNaN(id) || id <= 0) {
        errors.push('Invalid ID');
      } else {
        sanitized.id = id;
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitized: errors.length === 0 ? sanitized : undefined
    };
  }

  // Section content validation
  static validateSectionContent(sectionKey: string, content: any): ValidationResult {
    const errors: string[] = [];
    const sanitized: any = {};

    // Section key validation
    if (!this.validateIdentifier(sectionKey) || sectionKey.length > 50) {
      errors.push('Invalid section key');
    }

    // Content validation
    if (content && typeof content === 'object') {
      // Title validation
      if (content.title) {
        if (typeof content.title !== 'string' || content.title.length > 200) {
          errors.push('Title must be a string with max 200 characters');
        } else {
          sanitized.title = this.sanitizeHtml(content.title.trim());
        }
      }

      // A text that the owner may empty: an introduction, a strapline, a
      // biography. An empty one is kept. It says "show nothing here", where no
      // value at all means the standard text. A title is not in this group: a
      // section keeps its heading.
      const optionalText = (key: string, name: string, max: number) => {
        const value = content[key];
        if (value === undefined || value === null) return;
        if (typeof value !== 'string' || value.length > max) {
          errors.push(`${name} must be a string with max ${max} characters`);
        } else {
          sanitized[key] = this.sanitizeHtml(value.trim());
        }
      };

      optionalText('description', 'Description', 2000);
      optionalText('subtitle', 'Subtitle', 500);

      // Handle nested arrays (like jobs in experience section)
      if (content.jobs && Array.isArray(content.jobs)) {
        sanitized.jobs = this.limitedList(errors, 'Jobs', content.jobs, 20).map((job: any, index: number) => {
          const name = `Job ${index + 1}`;
          const sanitizedJob = this.limitedFields(errors, name, job, [
            ['title', 200],
            ['role', 200],
            ['company', 200],
            ['description', 1000],
            ['period', 100],
            ['location', 100],
          ]);
          if (Array.isArray(job?.tags)) {
            sanitizedJob.tags = this.limitedWords(errors, `${name}, tags`, job.tags, 50, 10);
          }
          return sanitizedJob;
        });
      }

      // Handle items array (for the awards and education sections)
      if (content.items && Array.isArray(content.items)) {
        sanitized.items = this.limitedList(errors, 'Items', content.items, 20).map((item: any, index: number) => {
          const sanitizedItem = this.limitedFields(errors, `Item ${index + 1}`, item, [
            ['title', 200],
            ['issuer', 200],
            ['year', 20],
            ['description', 1000],
            // Education fields
            ['degree', 200],
            ['institution', 200],
            ['period', 100],
            ['specialization', 200],
            ['details', 1000],
            // Common fields
            ['icon', 50],
          ]);
          const link = this.httpLink(item?.link);
          if (link) sanitizedItem.link = link;
          return sanitizedItem;
        });
      }

      // Handle About section fields
      optionalText('bio', 'Bio', 5000);

      // The summary at the top of /resume. An empty one is kept: it says "show
      // no summary", where none at all means the biography.
      if (typeof content.resume_summary === 'string') {
        if (content.resume_summary.length > RESUME_SUMMARY_MAX) {
          errors.push(`Resume summary must have max ${RESUME_SUMMARY_MAX} characters`);
        } else {
          sanitized.resume_summary = this.sanitizeHtml(content.resume_summary.trim());
        }
      }

      // The versions of the resume PDF, one for each target role. An empty list
      // is kept: it says "no versions", so "Save as PDF" asks nothing.
      if (Array.isArray(content.resume_targets)) {
        const limits = RESUME_TARGET_LIMITS;
        // An entry over a limit is an error, like a long text: the editor shows
        // what it sent, so a silent cut would look saved until the next load.
        const words = (value: unknown, each: number, most: number, name: string) =>
          this.limitedWords(errors, name, Array.isArray(value) ? value : [], each, most);
        // A text over its limit is an error above, and it is not cleaned.
        const within = (value: string, max: number) => (value.length > max ? '' : this.sanitizeHtml(value));
        const targets: any[] = [];

        if (content.resume_targets.length > limits.versions) {
          errors.push(`Resume versions: max ${limits.versions}`);
        }
        content.resume_targets.slice(0, limits.versions).forEach((item: any, index: number) => {
          if (!item || typeof item !== 'object') return;
          const label = typeof item.label === 'string' ? item.label.trim() : '';
          const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
          if (label.length > limits.label) {
            errors.push(`Resume version ${index + 1}: the role must have max ${limits.label} characters`);
          }
          if (summary.length > RESUME_SUMMARY_MAX) {
            errors.push(`Resume version ${index + 1}: the summary must have max ${RESUME_SUMMARY_MAX} characters`);
          }
          const headline = typeof item.headline === 'string' ? item.headline.trim() : '';
          if (headline.length > limits.headline) {
            errors.push(`Resume version ${index + 1}: the headline must have max ${limits.headline} characters`);
          }
          // A version with no role name cannot be chosen, so it is not kept.
          if (!label) return;
          // A list that was never saved stays away: it means "as the general
          // PDF", where an empty one means "leave this section out".
          const optional: any = {};
          if (headline) optional.headline = within(headline, limits.headline);
          if (Array.isArray(item.experience)) {
            if (item.experience.length > limits.roles) {
              errors.push(`Resume version ${index + 1}, experience: max ${limits.roles} jobs`);
            }
            optional.experience = item.experience
              .filter((job: any) => job && typeof job.company === 'string' && job.company.trim())
              .map((job: any) => ({
                company: this.sanitizeHtml(job.company.trim().slice(0, 200)),
                bullets: words(
                  job.bullets,
                  limits.bullet,
                  limits.bullets,
                  `Resume version ${index + 1}, ${job.company.trim().slice(0, 40)}`
                ),
              }));
          }
          for (const key of RESUME_PICKS) {
            if (Array.isArray(item[key])) {
              optional[key] = words(item[key], limits.pick, limits.picks, `Resume version ${index + 1}, ${key}`);
            }
          }
          targets.push({
            ...optional,
            label: within(label, limits.label),
            summary: within(summary, RESUME_SUMMARY_MAX),
            skills: words(item.skills, limits.skill, limits.skills, `Resume version ${index + 1}, skills`),
            certifications: words(
              item.certifications,
              limits.certification,
              limits.certifications,
              `Resume version ${index + 1}, certifications`
            ),
          });
        });
        sanitized.resume_targets = targets;
      }

      // Handle skills array (for about section)
      if (content.skills && Array.isArray(content.skills)) {
        sanitized.skills = this.limitedWords(errors, 'Skills', content.skills, 50, 50);
      }

      // The pull quote beside the About portrait.
      if (content.quote && typeof content.quote === 'object') {
        const quote: any = {};
        // An empty text is kept: it says "hide the quote", where no quote at
        // all means the default one.
        if (typeof content.quote.text === 'string') {
          quote.text = this.limitedText(errors, 'Quote', content.quote.text, 300);
        }
        if (quote.text && content.quote.attribution) {
          quote.attribution = this.limitedText(errors, 'Quote attribution', content.quote.attribution, 200);
        }
        if ('text' in quote) sanitized.quote = quote;
      }

      // "What you get". An item with no words is left out; an empty list is
      // kept, because it says "show no block".
      if (Array.isArray(content.benefits)) {
        sanitized.benefits = this.limitedList(
          errors,
          'Benefits',
          content.benefits
            .map((item: any, index: number) =>
              this.limitedFields(errors, `Benefit ${index + 1}`, item, [
                ['title', ABOUT_BENEFIT_LIMITS.title],
                ['text', ABOUT_BENEFIT_LIMITS.text],
              ])
            )
            .filter((item: any) => item.title || item.text),
          ABOUT_BENEFIT_LIMITS.items
        );
      }

      // "Beyond tech" interests. `icon` is a closed set the renderer looks up,
      // so an unknown name falls back.
      if (content.interests && Array.isArray(content.interests)) {
        sanitized.interests = this.limitedList(
          errors,
          'Interests',
          content.interests
            .map((item: any, index: number) => {
              const out: any = {};
              if (item?.label) out.label = this.limitedText(errors, `Interest ${index + 1}`, item.label, 40);
              out.icon = interestIcon(item?.icon);
              return out;
            })
            .filter((item: any) => item.label),
          6
        );
      }

      // Handle Community Section Arrays
      if (content.communityEvents && Array.isArray(content.communityEvents)) {
        sanitized.communityEvents = this.limitedList(errors, 'Community events', content.communityEvents, 50).map(
          (item: any, index: number) => {
            const sanitizedItem = this.limitedFields(errors, `Community event ${index + 1}`, item, [
              ['title', 200],
              ['date', 100],
              ['role', 100],
              ['topic', 500],
              ['venue', 200],
              ['type', 50],
            ]);
            const link = this.httpLink(item?.link);
            if (link) sanitizedItem.link = link;
            if (item?.id) sanitizedItem.id = item.id; // Preserve ID
            return sanitizedItem;
          }
        );
      }

      if (content.pastEvents && Array.isArray(content.pastEvents)) {
        sanitized.pastEvents = this.limitedList(errors, 'Past events', content.pastEvents, 100).map(
          (item: any, index: number) =>
            this.limitedFields(errors, `Past event ${index + 1}`, item, [
              ['title', 200],
              ['date', 100],
            ])
        );
      }

      if (content.mlsaInvolvements && Array.isArray(content.mlsaInvolvements)) {
        sanitized.mlsaInvolvements = this.limitedList(errors, 'MLSA involvements', content.mlsaInvolvements, 50).map(
          (item: any, index: number) => {
            const sanitizedItem = this.limitedFields(errors, `MLSA involvement ${index + 1}`, item, [
              ['title', 200],
              ['date', 100],
              ['type', 50],
            ]);
            const link = this.httpLink(item?.link);
            if (link) sanitizedItem.link = link;
            return sanitizedItem;
          }
        );
      }

      // Handle Publications Section Arrays (articles and journals)
      const publication = (name: string) => (item: any, index: number) => {
        const sanitizedItem = this.limitedFields(errors, `${name} ${index + 1}`, item, [
          ['title', 500],
          ['publisher', 200],
          ['date', 50],
          ['doi', 100, 'DOI'],
        ]);
        const link = this.httpLink(item?.link);
        if (link) sanitizedItem.link = link;
        return sanitizedItem;
      };
      if (content.articles && Array.isArray(content.articles)) {
        sanitized.articles = this.limitedList(errors, 'Articles', content.articles, 50).map(publication('Article'));
      }
      if (content.journals && Array.isArray(content.journals)) {
        sanitized.journals = this.limitedList(errors, 'Journals', content.journals, 50).map(publication('Journal'));
      }

      // Handle Blog Settings (nested in publications)
      if (content.blog && typeof content.blog === 'object') {
        sanitized.blog = {
            showCategories: content.blog.showCategories !== false,
            maxPosts: typeof content.blog.maxPosts === 'number' ? Math.min(Math.max(content.blog.maxPosts, 1), 20) : 6,
            blogUrl: 'https://blog.suzarilshah.uk' // Fixed URL for security
        };
      }

      // Handle Hero Section fields
      if (content.headline) {
        if (typeof content.headline !== 'string' || content.headline.length > 200) {
          errors.push('Headline must be a string with max 200 characters');
        } else {
          sanitized.headline = this.sanitizeHtml(content.headline.trim());
        }
      }

      optionalText('subheadline', 'Subheadline', 300);

      if (content.typing_phrases && Array.isArray(content.typing_phrases)) {
        sanitized.typing_phrases = this.limitedWords(errors, 'Typing phrases', content.typing_phrases, 100, 20);
      }

      // One fixed line under the headline, which replaced the typewriter.
      if (content.tagline) {
        if (typeof content.tagline !== 'string' || content.tagline.length > 300) {
          errors.push('Tagline must be a string with max 300 characters');
        } else {
          sanitized.tagline = this.sanitizeHtml(content.tagline.trim());
        }
      }

      // Credentials are the hero's proof, so a bad URL here is worse than a
      // missing one: a dead verification link undermines the claim it backs.
      if (content.credentials && Array.isArray(content.credentials)) {
        sanitized.credentials = this.limitedList(
          errors,
          'Credentials',
          content.credentials
            .map((credential: any, index: number) => {
              const out = this.limitedFields(errors, `Credential ${index + 1}`, credential, [
                ['label', 60, 'name'],
                ['issuer', 60],
                ['since', 20],
              ]);
              if (credential?.url && this.isSafeHttpUrl(credential.url)) {
                const url = String(credential.url).trim();
                if (url.length > this.MAX_URL_LENGTH) {
                  errors.push(`The link of "${out.label || 'a credential'}" must have max ${this.MAX_URL_LENGTH} characters`);
                } else {
                  out.url = url;
                }
              }
              return out;
            })
            .filter((credential: any) => credential.label),
          4
        );
      }

      for (const key of ['primary_cta', 'secondary_cta'] as const) {
        const cta = content[key];
        if (cta && typeof cta === 'object') {
          const out: any = {};
          if (cta.label) {
            const button = key === 'primary_cta' ? 'Primary button' : 'Secondary button';
            out.label = this.limitedText(errors, `${button}, label`, cta.label, 60);
          }
          // Same-page anchors and absolute http(s) only. A CTA is the most
          // clicked thing on the page; it must not become a javascript: sink.
          if (typeof cta.href === 'string') {
            const href = cta.href.trim();
            if (href.length > this.MAX_URL_LENGTH) {
              errors.push(`A button link must have max ${this.MAX_URL_LENGTH} characters`);
            } else if (this.isLinkHref(href)) {
              out.href = href;
            }
          }
          if (out.label || out.href) sanitized[key] = out;
        }
      }

      if (content.curved_text) {
        if (typeof content.curved_text !== 'string' || content.curved_text.length > 50) {
          errors.push('Curved text must be a string with max 50 characters');
        } else {
          sanitized.curved_text = this.sanitizeHtml(content.curved_text.trim());
        }
      }

      // Handle Work Experience array (for experience section)
      if (content.work_experience && Array.isArray(content.work_experience)) {
        sanitized.work_experience = this.limitedList(errors, 'Work experience', content.work_experience, 20).map(
          (job: any, index: number) => {
            const name = `Work experience ${index + 1}`;
            const sanitizedJob = this.limitedFields(errors, name, job, [
              ['company', 200],
              ['role', 200],
              ['period', 100],
              ['location', 100],
              ['description', 1000],
              ['type', 50],
            ]);
            if (Array.isArray(job?.tags)) {
              sanitizedJob.tags = this.limitedWords(errors, `${name}, tags`, job.tags, 50, 10);
            }
            return sanitizedJob;
          }
        );
      }

      // Handle Project Management array (for experience section)
      if (content.project_management && Array.isArray(content.project_management)) {
        sanitized.project_management = this.limitedList(errors, 'Project management', content.project_management, 20).map(
          (pm: any, index: number) => {
            const name = `Project management ${index + 1}`;
            const sanitizedPM = this.limitedFields(errors, name, pm, [
              ['company', 200],
              ['role', 200],
              ['period', 100],
              ['location', 100],
              ['description', 1000],
              ['type', 50],
              ['team_size', 50, 'team size'],
              ['budget', 50],
            ]);
            // [the field, the longest entry, the most entries, its name in an error]
            for (const [field, each, most, label] of [
              ['methodologies', 50, 10, 'methodologies'],
              ['tools', 50, 20, 'tools'],
              ['key_achievements', 200, 10, 'key achievements'],
              ['tags', 50, 10, 'tags'],
            ] as const) {
              if (Array.isArray(pm?.[field])) {
                sanitizedPM[field] = this.limitedWords(errors, `${name}, ${label}`, pm[field], each, most);
              }
            }
            return sanitizedPM;
          }
        );
      }

      // Handle Experience section visual toggles
      if (content.show_typing_effect !== undefined) {
        sanitized.show_typing_effect = Boolean(content.show_typing_effect);
      }
      if (content.show_curved_text !== undefined) {
        sanitized.show_curved_text = Boolean(content.show_curved_text);
      }
      if (content.show_parallax_background !== undefined) {
        sanitized.show_parallax_background = Boolean(content.show_parallax_background);
      }
      if (content.curved_text_repeat !== undefined) {
        sanitized.curved_text_repeat = Math.min(Math.max(parseInt(content.curved_text_repeat) || 3, 1), 5);
      }

      // Contact section. An empty value is kept: it hides that line, where no
      // value at all means the default one.
      if (typeof content.email === 'string') {
        sanitized.email = this.limitedText(errors, 'Email', content.email, 200);
      }
      for (const key of ['bookingUrl', 'linkedin', 'github', 'twitter', 'website'] as const) {
        if (typeof content[key] !== 'string') continue;
        const url = content[key].trim();
        if (url.length > this.MAX_URL_LENGTH) {
          errors.push(`The ${key} link must have max ${this.MAX_URL_LENGTH} characters`);
        } else if (url && !this.isSafeHttpUrl(url)) {
          errors.push(`The ${key} link must start with https://`);
        } else {
          sanitized[key] = url;
        }
      }

      // Skills section: header copy plus the capability matrix. `icon` and
      // `color` are closed sets because the renderer looks them up in a map.
      // An empty eyebrow or introduction is kept, as the texts above.
      if (typeof content.eyebrow === 'string') {
        sanitized.eyebrow = this.limitedText(errors, 'Eyebrow', content.eyebrow, 100);
      }
      if (content.heading) {
        sanitized.heading = this.limitedText(errors, 'Heading', content.heading, 200);
      }
      if (typeof content.intro === 'string') {
        sanitized.intro = this.limitedText(errors, 'Introduction', content.intro, 1000);
      }
      if (content.categories && Array.isArray(content.categories)) {
        const allowedIcons = ['cloud', 'container', 'blocks', 'workflow', 'code', 'database', 'terminal', 'award'];
        const allowedColors = ['primary', 'indigo', 'violet', 'emerald'];

        sanitized.categories = this.limitedList(errors, 'Categories', content.categories, 12).map(
          (category: any, index: number) => ({
            title: this.limitedText(errors, `Category ${index + 1}, title`, category?.title || '', 100),
            icon: allowedIcons.includes(category?.icon) ? category.icon : 'cloud',
            color: allowedColors.includes(category?.color) ? category.color : 'primary',
            skills: Array.isArray(category?.skills)
              ? this.limitedWords(errors, `Category ${index + 1}, skills`, category.skills, 60, 20)
              : [],
          })
        );
      }

    } else {
      errors.push('Content must be a valid object');
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitized: errors.length === 0 ? { sectionKey, content: sanitized } : undefined
    };
  }

  // File upload validation
  static validateFileUpload(file: File): ValidationResult {
    const errors: string[] = [];

    if (!file) {
      errors.push('No file provided');
      return { isValid: false, errors };
    }

    // File size validation (max 15MB)
    const maxSize = 15 * 1024 * 1024;
    if (file.size > maxSize) {
      errors.push('File size exceeds 15MB limit');
    }

    // File type validation
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/svg+xml', 'image/webp',
      'application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!allowedTypes.includes(file.type)) {
      errors.push('File type not allowed');
    }

    // File name validation
    if (!/^[a-zA-Z0-9._-]+$/.test(file.name)) {
      errors.push('File name contains invalid characters');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}
