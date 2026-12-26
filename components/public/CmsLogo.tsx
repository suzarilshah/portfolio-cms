interface LogoSettings {
  logo_text?: string | null;
  logo_highlight?: string | null;
  logo_url?: string | null;
}

/** The owner's logo from the CMS: a picture if there is one, else the two words. */
export default function CmsLogo({ settings }: { settings?: LogoSettings | null }) {
  const text = settings?.logo_text || 'SUZARIL';
  const highlight = settings?.logo_highlight || 'SHAH';
  if (settings?.logo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={settings.logo_url} alt={`${text} ${highlight}`} className="h-8 w-auto object-contain" />;
  }
  return (
    <span className="whitespace-nowrap font-bold tracking-tight text-ink">
      {text} <span className="text-accent">{highlight}</span>
    </span>
  );
}
