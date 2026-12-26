/**
 * JSON for a <script type="application/ld+json"> body. Escaping `<` stops a
 * CMS value containing `</script>` from closing the tag early; the `\u003c` escape is
 * still a valid JSON string escape, so parsers see the original text.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
