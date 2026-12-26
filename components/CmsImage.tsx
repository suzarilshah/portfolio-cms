import Image from 'next/image';
import { canOptimise } from '@/lib/images';

/**
 * An image whose URL came from the CMS. Fills its nearest positioned parent.
 *
 * Uploads are full-size originals (the portrait alone is several megabytes),
 * so they go through the Next optimiser, which sends a size that fits. The
 * optimiser throws on a host it does not know, and the CMS accepts any URL, so
 * other hosts fall back to a plain <img> rather than breaking the page.
 */
export default function CmsImage({
  src,
  alt,
  sizes,
  className = '',
}: {
  src: string;
  alt: string;
  /** How wide it is drawn. Without this the browser downloads the largest size. */
  sizes: string;
  className?: string;
}) {
  if (!canOptimise(src)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading="lazy" decoding="async" className={`absolute inset-0 h-full w-full ${className}`} />;
  }
  return <Image src={src} alt={alt} fill sizes={sizes} className={className} />;
}
