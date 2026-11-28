import { useTheme } from '../context/ThemeContext';

type BrandProps = {
  variant?: 'wordmark' | 'mark';
  surface?: 'theme' | 'dark' | 'light';
  className?: string;
};

export default function Brand({ variant = 'wordmark', surface = 'theme', className = '' }: BrandProps) {
  const isMark = variant === 'mark';
  const { resolvedTheme } = useTheme();
  const wordmarkSrc = (surface === 'dark' || (surface === 'theme' && resolvedTheme === 'dark'))
    ? '/brand/nexora-wordmark.png'
    : '/brand/nexora-wordmark-light.png';

  return (
    <img
      src={isMark ? '/brand/nexora-mark.png' : wordmarkSrc}
      alt="Nexora | Business OS"
      className={`block object-contain ${isMark ? 'h-10 w-10' : 'h-10 w-auto max-w-[13rem]'} ${className}`}
    />
  );
}
