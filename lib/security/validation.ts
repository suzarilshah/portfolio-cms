import { RESUME_PICKS, RESUME_SUMMARY_MAX, RESUME_TARGET_LIMITS, interestIcon } from '@/lib/content/about';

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
        sanitized.impact = data.impact
          .slice(0, 12)
          .map((item: any) => {
            const metricRaw = typeof item?.metric === 'string' ? item.metric : '';
            const valueRaw = typeof item?.value === 'string' ? item.value : '';

            const metric = this.sanitizeHtml(metricRaw.trim()).slice(0, 80);
            const value = this.sanitizeHtml(valueRaw.trim()).slice(0, 80);

            return { metric, value };
          })
          .filter((item: any) => item.metric.length > 0 && item.value.length > 0)
          .slice(0, 10); // Max 10 impact items
      }
    }

    // Technologies validation (array of strings)
    if (data.technologies) {
      if (!Array.isArray(data.technologies)) {
        errors.push('Technologies must be an array');
      } else {
        sanitized.technologies = data.technologies
          .filter((item: any) => typeof item === 'string' && item.length <= 100)
          .map((item: string) => this.sanitizeHtml(item.trim()))
          .slice(0, 20); // Max 20 technologies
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

      // Description validation
      if (content.description) {
        if (typeof content.description !== 'string' || content.description.length > 2000) {
          errors.push('Description must be a string with max 2000 characters');
        } else {
          sanitized.description = this.sanitizeHtml(content.description.trim());
        }
      }

      // Subtitle validation
      if (content.subtitle) {
        if (typeof content.subtitle !== 'string' || content.subtitle.length > 500) {
          errors.push('Subtitle must be a string with max 500 characters');
        } else {
          sanitized.subtitle = this.sanitizeHtml(content.subtitle.trim());
        }
      }

      // Handle nested arrays (like jobs in experience section)
      if (content.jobs && Array.isArray(content.jobs)) {
        sanitized.jobs = content.jobs.slice(0, 20).map((job: any) => {
          const sanitizedJob: any = {};
          if (job.title) {
            sanitizedJob.title = this.sanitizeHtml((job.title as string).trim().substring(0, 200));
          }
          if (job.role) {
            sanitizedJob.role = this.sanitizeHtml((job.role as string).trim().substring(0, 200));
          }
          if (job.company) {
            sanitizedJob.company = this.sanitizeHtml((job.company as string).trim().substring(0, 200));
          }
          if (job.description) {
            sanitizedJob.description = this.sanitizeHtml((job.description as string).trim().substring(0, 1000));
          }
          if (job.period) {
            sanitizedJob.period = this.sanitizeHtml((job.period as string).trim().substring(0, 100));
          }
          if (job.location) {
            sanitizedJob.location = this.sanitizeHtml((job.location as string).trim().substring(0, 100));
          }
          if (job.tags && Array.isArray(job.tags)) {
            sanitizedJob.tags = job.tags
              .filter((tag: any) => typeof tag === 'string' && tag.length <= 50)
              .map((tag: string) => this.sanitizeHtml(tag.trim()))
              .slice(0, 10);
          }
          return sanitizedJob;
        });
      }

      // Handle items array (for awards section)
      if (content.items && Array.isArray(content.items)) {
        sanitized.items = content.items.slice(0, 20).map((item: any) => {
          const sanitizedItem: any = {};
          if (item.title) {
            sanitizedItem.title = this.sanitizeHtml((item.title as string).trim().substring(0, 200));
          }
          if (item.issuer) {
            sanitizedItem.issuer = this.sanitizeHtml((item.issuer as string).trim().substring(0, 200));
          }
          if (item.year) {
            sanitizedItem.year = this.sanitizeHtml((item.year as string).trim().substring(0, 20));
          }
          if (item.description) {
            sanitizedItem.description = this.sanitizeHtml((item.description as string).trim().substring(0, 1000));
          }
          // Education fields
          if (item.degree) {
            sanitizedItem.degree = this.sanitizeHtml((item.degree as string).trim().substring(0, 200));
          }
          if (item.institution) {
            sanitizedItem.institution = this.sanitizeHtml((item.institution as string).trim().substring(0, 200));
          }
          if (item.period) {
            sanitizedItem.period = this.sanitizeHtml((item.period as string).trim().substring(0, 100));
          }
          if (item.specialization) {
            sanitizedItem.specialization = this.sanitizeHtml((item.specialization as string).trim().substring(0, 200));
          }
          if (item.details) {
            sanitizedItem.details = this.sanitizeHtml((item.details as string).trim().substring(0, 1000));
          }
          // Common fields
          if (item.icon) {
            sanitizedItem.icon = this.sanitizeHtml((item.icon as string).trim().substring(0, 50));
          }
          if (item.link) {
             try {
                const url = new URL(item.link);
                if (['http:', 'https:'].includes(url.protocol)) {
                    sanitizedItem.link = url.toString();
                }
             } catch {
                // invalid link, ignore or strip
             }
          }
          return sanitizedItem;
        });
      }

      // Handle About section fields
      if (content.bio) {
        if (typeof content.bio !== 'string' || content.bio.length > 5000) {
          errors.push('Bio must be a string with max 5000 characters');
        } else {
          sanitized.bio = this.sanitizeHtml(content.bio.trim());
        }
      }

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
        const words = (value: unknown, each: number, most: number, name: string) => {
          const items = (Array.isArray(value) ? value : [])
            .filter((item: unknown): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean);
          if (items.length > most) errors.push(`${name}: max ${most}`);
          for (const item of items) {
            if (item.length > each) errors.push(`${name}: "${item.slice(0, 30)}…" must have max ${each} characters`);
          }
          return items.map((item) => this.sanitizeHtml(item));
        };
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
          if (headline) optional.headline = this.sanitizeHtml(headline);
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
            label: this.sanitizeHtml(label),
            summary: this.sanitizeHtml(summary),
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
        sanitized.skills = content.skills
          .filter((item: any) => typeof item === 'string' && item.length <= 50)
          .map((item: string) => this.sanitizeHtml(item.trim()))
          .slice(0, 50); // Max 50 skills
      }

      // The pull quote beside the About portrait.
      if (content.quote && typeof content.quote === 'object') {
        const quote: any = {};
        // An empty text is kept: it says "hide the quote", where no quote at
        // all means the default one.
        if (typeof content.quote.text === 'string') {
          quote.text = this.sanitizeHtml(content.quote.text.trim().substring(0, 300));
        }
        if (quote.text && content.quote.attribution) {
          quote.attribution = this.sanitizeHtml(
            String(content.quote.attribution).trim().substring(0, 200)
          );
        }
        if ('text' in quote) sanitized.quote = quote;
      }

      // "Beyond tech" interests. `icon` is a closed set the renderer looks up,
      // so an unknown name falls back.
      if (content.interests && Array.isArray(content.interests)) {
        sanitized.interests = content.interests
          .slice(0, 6)
          .map((item: any) => {
            const out: any = {};
            if (item?.label) {
              out.label = this.sanitizeHtml(String(item.label).trim().substring(0, 40));
            }
            out.icon = interestIcon(item?.icon);
            return out;
          })
          .filter((item: any) => item.label);
      }

      // Handle Community Section Arrays
      if (content.communityEvents && Array.isArray(content.communityEvents)) {
        sanitized.communityEvents = content.communityEvents.slice(0, 50).map((item: any) => {
            const sanitizedItem: any = {};
            if (item.title) sanitizedItem.title = this.sanitizeHtml((item.title as string).trim().substring(0, 200));
            if (item.date) sanitizedItem.date = this.sanitizeHtml((item.date as string).trim().substring(0, 100));
            if (item.role) sanitizedItem.role = this.sanitizeHtml((item.role as string).trim().substring(0, 100));
            if (item.topic) sanitizedItem.topic = this.sanitizeHtml((item.topic as string).trim().substring(0, 500));
            if (item.venue) sanitizedItem.venue = this.sanitizeHtml((item.venue as string).trim().substring(0, 200));
            if (item.type) sanitizedItem.type = this.sanitizeHtml((item.type as string).trim().substring(0, 50));
            if (item.link) {
                try {
                    const url = new URL(item.link);
                    if (['http:', 'https:'].includes(url.protocol)) sanitizedItem.link = url.toString();
                } catch {}
            }
            if (item.id) sanitizedItem.id = item.id; // Preserve ID
            return sanitizedItem;
        });
      }

      if (content.pastEvents && Array.isArray(content.pastEvents)) {
        sanitized.pastEvents = content.pastEvents.slice(0, 100).map((item: any) => {
            const sanitizedItem: any = {};
            if (item.title) sanitizedItem.title = this.sanitizeHtml((item.title as string).trim().substring(0, 200));
            if (item.date) sanitizedItem.date = this.sanitizeHtml((item.date as string).trim().substring(0, 100));
            return sanitizedItem;
        });
      }

      if (content.mlsaInvolvements && Array.isArray(content.mlsaInvolvements)) {
        sanitized.mlsaInvolvements = content.mlsaInvolvements.slice(0, 50).map((item: any) => {
            const sanitizedItem: any = {};
            if (item.title) sanitizedItem.title = this.sanitizeHtml((item.title as string).trim().substring(0, 200));
            if (item.date) sanitizedItem.date = this.sanitizeHtml((item.date as string).trim().substring(0, 100));
            if (item.type) sanitizedItem.type = this.sanitizeHtml((item.type as string).trim().substring(0, 50));
            if (item.link) {
                try {
                    const url = new URL(item.link);
                    if (['http:', 'https:'].includes(url.protocol)) sanitizedItem.link = url.toString();
                } catch {}
            }
            return sanitizedItem;
        });
      }

      // Handle Publications Section Arrays (articles and journals)
      if (content.articles && Array.isArray(content.articles)) {
        sanitized.articles = content.articles.slice(0, 50).map((item: any) => {
            const sanitizedItem: any = {};
            if (item.title) sanitizedItem.title = this.sanitizeHtml((item.title as string).trim().substring(0, 500));
            if (item.publisher) sanitizedItem.publisher = this.sanitizeHtml((item.publisher as string).trim().substring(0, 200));
            if (item.date) sanitizedItem.date = this.sanitizeHtml((item.date as string).trim().substring(0, 50));
            if (item.link) {
                try {
                    const url = new URL(item.link);
                    if (['http:', 'https:'].includes(url.protocol)) sanitizedItem.link = url.toString();
                } catch {}
            }
            if (item.doi) sanitizedItem.doi = this.sanitizeHtml((item.doi as string).trim().substring(0, 100));
            return sanitizedItem;
        });
      }

      if (content.journals && Array.isArray(content.journals)) {
        sanitized.journals = content.journals.slice(0, 50).map((item: any) => {
            const sanitizedItem: any = {};
            if (item.title) sanitizedItem.title = this.sanitizeHtml((item.title as string).trim().substring(0, 500));
            if (item.publisher) sanitizedItem.publisher = this.sanitizeHtml((item.publisher as string).trim().substring(0, 200));
            if (item.date) sanitizedItem.date = this.sanitizeHtml((item.date as string).trim().substring(0, 50));
            if (item.link) {
                try {
                    const url = new URL(item.link);
                    if (['http:', 'https:'].includes(url.protocol)) sanitizedItem.link = url.toString();
                } catch {}
            }
            if (item.doi) sanitizedItem.doi = this.sanitizeHtml((item.doi as string).trim().substring(0, 100));
            return sanitizedItem;
        });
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

      if (content.subheadline) {
        if (typeof content.subheadline !== 'string' || content.subheadline.length > 300) {
          errors.push('Subheadline must be a string with max 300 characters');
        } else {
          sanitized.subheadline = this.sanitizeHtml(content.subheadline.trim());
        }
      }

      if (content.typing_phrases && Array.isArray(content.typing_phrases)) {
        sanitized.typing_phrases = content.typing_phrases
          .filter((item: any) => typeof item === 'string' && item.length <= 100)
          .map((item: string) => this.sanitizeHtml(item.trim()))
          .filter(Boolean)
          .slice(0, 20); // Max 20 phrases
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
        sanitized.credentials = content.credentials
          .slice(0, 4)
          .map((credential: any) => {
            const out: any = {};
            if (credential?.label) {
              out.label = this.sanitizeHtml(String(credential.label).trim().substring(0, 60));
            }
            if (credential?.issuer) {
              out.issuer = this.sanitizeHtml(String(credential.issuer).trim().substring(0, 60));
            }
            if (credential?.since) {
              out.since = this.sanitizeHtml(String(credential.since).trim().substring(0, 20));
            }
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
          .filter((credential: any) => credential.label);
      }

      for (const key of ['primary_cta', 'secondary_cta'] as const) {
        const cta = content[key];
        if (cta && typeof cta === 'object') {
          const out: any = {};
          if (cta.label) {
            out.label = this.sanitizeHtml(String(cta.label).trim().substring(0, 60));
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
        sanitized.work_experience = content.work_experience.slice(0, 20).map((job: any) => {
          const sanitizedJob: any = {};
          if (job.company) sanitizedJob.company = this.sanitizeHtml((job.company as string).trim().substring(0, 200));
          if (job.role) sanitizedJob.role = this.sanitizeHtml((job.role as string).trim().substring(0, 200));
          if (job.period) sanitizedJob.period = this.sanitizeHtml((job.period as string).trim().substring(0, 100));
          if (job.location) sanitizedJob.location = this.sanitizeHtml((job.location as string).trim().substring(0, 100));
          if (job.description) sanitizedJob.description = this.sanitizeHtml((job.description as string).trim().substring(0, 1000));
          if (job.type) sanitizedJob.type = this.sanitizeHtml((job.type as string).trim().substring(0, 50));
          if (job.tags && Array.isArray(job.tags)) {
            sanitizedJob.tags = job.tags
              .filter((tag: any) => typeof tag === 'string' && tag.length <= 50)
              .map((tag: string) => this.sanitizeHtml(tag.trim()))
              .slice(0, 10);
          }
          return sanitizedJob;
        });
      }

      // Handle Project Management array (for experience section)
      if (content.project_management && Array.isArray(content.project_management)) {
        sanitized.project_management = content.project_management.slice(0, 20).map((pm: any) => {
          const sanitizedPM: any = {};
          if (pm.company) sanitizedPM.company = this.sanitizeHtml((pm.company as string).trim().substring(0, 200));
          if (pm.role) sanitizedPM.role = this.sanitizeHtml((pm.role as string).trim().substring(0, 200));
          if (pm.period) sanitizedPM.period = this.sanitizeHtml((pm.period as string).trim().substring(0, 100));
          if (pm.location) sanitizedPM.location = this.sanitizeHtml((pm.location as string).trim().substring(0, 100));
          if (pm.description) sanitizedPM.description = this.sanitizeHtml((pm.description as string).trim().substring(0, 1000));
          if (pm.type) sanitizedPM.type = this.sanitizeHtml((pm.type as string).trim().substring(0, 50));
          if (pm.team_size) sanitizedPM.team_size = this.sanitizeHtml((pm.team_size as string).trim().substring(0, 50));
          if (pm.budget) sanitizedPM.budget = this.sanitizeHtml((pm.budget as string).trim().substring(0, 50));
          if (pm.methodologies && Array.isArray(pm.methodologies)) {
            sanitizedPM.methodologies = pm.methodologies
              .filter((m: any) => typeof m === 'string' && m.length <= 50)
              .map((m: string) => this.sanitizeHtml(m.trim()))
              .slice(0, 10);
          }
          if (pm.tools && Array.isArray(pm.tools)) {
            sanitizedPM.tools = pm.tools
              .filter((t: any) => typeof t === 'string' && t.length <= 50)
              .map((t: string) => this.sanitizeHtml(t.trim()))
              .slice(0, 20);
          }
          if (pm.key_achievements && Array.isArray(pm.key_achievements)) {
            sanitizedPM.key_achievements = pm.key_achievements
              .filter((a: any) => typeof a === 'string' && a.length <= 200)
              .map((a: string) => this.sanitizeHtml(a.trim()))
              .slice(0, 10);
          }
          if (pm.tags && Array.isArray(pm.tags)) {
            sanitizedPM.tags = pm.tags
              .filter((tag: any) => typeof tag === 'string' && tag.length <= 50)
              .map((tag: string) => this.sanitizeHtml(tag.trim()))
              .slice(0, 10);
          }
          return sanitizedPM;
        });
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
      // value at all means the default one. The texts are handled below.
      if (typeof content.email === 'string') {
        sanitized.email = this.sanitizeHtml(content.email.trim().substring(0, 200));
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
      if (content.eyebrow) {
        sanitized.eyebrow = this.sanitizeHtml(String(content.eyebrow).trim().substring(0, 100));
      }
      // An empty value is kept in these two sections. Without it the editor
      // would show its starting text again.
      if (sectionKey === 'projects' || sectionKey === 'contact') {
        for (const key of ['eyebrow', 'description'] as const) {
          if (content[key] === '') sanitized[key] = '';
        }
      }
      if (content.heading) {
        sanitized.heading = this.sanitizeHtml(String(content.heading).trim().substring(0, 200));
      }
      if (content.intro) {
        sanitized.intro = this.sanitizeHtml(String(content.intro).trim().substring(0, 1000));
      }
      if (content.categories && Array.isArray(content.categories)) {
        const allowedIcons = ['cloud', 'container', 'blocks', 'workflow', 'code', 'database', 'terminal', 'award'];
        const allowedColors = ['primary', 'indigo', 'violet', 'emerald'];

        sanitized.categories = content.categories.slice(0, 12).map((category: any) => ({
          title: this.sanitizeHtml(String(category?.title || '').trim().substring(0, 100)),
          icon: allowedIcons.includes(category?.icon) ? category.icon : 'cloud',
          color: allowedColors.includes(category?.color) ? category.color : 'primary',
          skills: Array.isArray(category?.skills)
            ? category.skills
                .filter((skill: any) => typeof skill === 'string' && skill.trim().length > 0 && skill.length <= 60)
                .map((skill: string) => this.sanitizeHtml(skill.trim()))
                .slice(0, 20)
            : [],
        }));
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
