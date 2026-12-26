/** Must match images.remotePatterns in next.config.js. */
const OPTIMISED = [/\.public\.blob\.vercel-storage\.com$/, /^images\.credly\.com$/, /^suzarilshah\.github\.io$/];

export function canOptimise(src: string): boolean {
  try {
    const { protocol, hostname } = new URL(src);
    return protocol === 'https:' && OPTIMISED.some((host) => host.test(hostname));
  } catch {
    return false;
  }
}
