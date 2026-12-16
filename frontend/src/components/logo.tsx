import Image from 'next/image';
interface LogoProps {
  size?: number;
  hideText?: boolean;
  textColor?: string;
  className?: string;
}

// Approved raster artwork: retain intrinsic proportions without recolouring.
export function LogoIcon({ size = 36 }: { size?: number }) {
  return <Image unoptimized src="/branding/digiabroad/logos/education-symbol.webp" alt="DigiAbroad" width={313} height={308} style={{ width: size, height: 'auto', flexShrink: 0 }} />;
}

export function Logo({ size = 36, hideText = false, textColor = 'dark', className = '' }: LogoProps) {
  if (hideText) return <div className={className}><LogoIcon size={size} /></div>;
  return (
    <div className={className} style={{ display: 'inline-flex', alignSelf: 'flex-start', width: 'fit-content', maxWidth: '100%', background: textColor === 'white' ? '#fff' : undefined, padding: textColor === 'white' ? 10 : undefined, borderRadius: 8 }}>
      <Image unoptimized src="/branding/digiabroad/logos/horizontal-with-domain.webp" alt="DigiAbroad" width={1170} height={308} style={{ width: size * 5.2, maxWidth: '100%', height: 'auto', objectFit: 'contain' }} />
    </div>
  );
}
