import { useEffect, useRef, useState } from 'react';
import { Headphones, Keyboard, Laptop, Package, Smartphone } from 'lucide-react';

export interface ProductVisualProps {
  name: string;
  category?: string;
  slug?: string;
  brand?: string | null;
  thumbnailUrl?: string | null;
  className?: string;
  zoomOnHover?: boolean;
}

const SLUG_FALLBACK_PHOTOS: Record<string, string> = {
  'iphone-16-pro-max':
    'https://images.unsplash.com/photo-1702184117235-56002cb13663?auto=format&fit=crop&w=900&q=85',
  'samsung-galaxy-s25-ultra':
    'https://images.unsplash.com/photo-1662947995689-ec5165848ad0?auto=format&fit=crop&w=900&q=85',
  'macbook-pro-14-m4-pro':
    'https://images.unsplash.com/photo-1535957998253-26ae1ef29506?auto=format&fit=crop&w=900&q=85',
  'sony-wh-1000xm5':
    'https://images.unsplash.com/photo-1591105866700-cb5d708ccd93?auto=format&fit=crop&w=900&q=85',
  'keychron-q1-pro':
    'https://images.unsplash.com/photo-1673431738089-c4fc9c2e96a7?auto=format&fit=crop&w=900&q=85',
};

const CATEGORY_FALLBACK_PHOTOS: Record<string, string> = {
  smartphones:
    'https://images.unsplash.com/photo-1710023038502-ba80a70a9f53?auto=format&fit=crop&w=900&q=85',
  laptops:
    'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=85',
  audio:
    'https://images.unsplash.com/photo-1561764933-2b6524b46d26?auto=format&fit=crop&w=900&q=85',
  accessories:
    'https://images.unsplash.com/photo-1604964432806-254d07c11f32?auto=format&fit=crop&w=900&q=85',
};

function resolveFallbackPhoto(slug?: string, category?: string, name?: string): string | null {
  if (slug) {
    const normalizedSlug = slug.trim().toLowerCase();
    if (SLUG_FALLBACK_PHOTOS[normalizedSlug]) {
      return SLUG_FALLBACK_PHOTOS[normalizedSlug];
    }
  }

  const hay = `${slug ?? ''} ${category ?? ''} ${name ?? ''}`.toLowerCase();
  if (
    hay.includes('iphone') ||
    hay.includes('galaxy') ||
    hay.includes('phone') ||
    hay.includes('mobile') ||
    hay.includes('điện thoại')
  ) {
    return CATEGORY_FALLBACK_PHOTOS.smartphones;
  }
  if (
    hay.includes('macbook') ||
    hay.includes('laptop') ||
    hay.includes('notebook') ||
    hay.includes('pc')
  ) {
    return CATEGORY_FALLBACK_PHOTOS.laptops;
  }
  if (
    hay.includes('sony') ||
    hay.includes('audio') ||
    hay.includes('headphone') ||
    hay.includes('airpods') ||
    hay.includes('tai nghe') ||
    hay.includes('xm5')
  ) {
    return CATEGORY_FALLBACK_PHOTOS.audio;
  }
  if (
    hay.includes('keychron') ||
    hay.includes('keyboard') ||
    hay.includes('accessor') ||
    hay.includes('bàn phím') ||
    hay.includes('chuột')
  ) {
    return CATEGORY_FALLBACK_PHOTOS.accessories;
  }
  return CATEGORY_FALLBACK_PHOTOS.smartphones;
}

function getCategoryIcon(category: string, name: string) {
  const lower = `${category} ${name}`.toLowerCase();
  if (lower.includes('phone') || lower.includes('mobile') || lower.includes('iphone')) {
    return Smartphone;
  }
  if (lower.includes('laptop') || lower.includes('macbook') || lower.includes('pc')) {
    return Laptop;
  }
  if (lower.includes('audio') || lower.includes('headphone') || lower.includes('sony')) {
    return Headphones;
  }
  if (lower.includes('accessor') || lower.includes('keyboard') || lower.includes('keychron')) {
    return Keyboard;
  }
  return Package;
}

export function ProductVisual({
  name,
  category = '',
  slug,
  brand,
  thumbnailUrl,
  className = 'aspect-[4/3]',
  zoomOnHover = true,
}: ProductVisualProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fallbackUrl = resolveFallbackPhoto(slug, category, name);
  const initialUrl =
    thumbnailUrl && !thumbnailUrl.includes('cdn.flashmart.dev') ? thumbnailUrl : fallbackUrl;

  const [currentSrc, setCurrentSrc] = useState<string | null>(initialUrl);
  const [exhausted, setExhausted] = useState<boolean>(!initialUrl);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  useEffect(() => {
    const nextInitial =
      thumbnailUrl && !thumbnailUrl.includes('cdn.flashmart.dev') ? thumbnailUrl : fallbackUrl;
    setCurrentSrc(nextInitial);
    setExhausted(!nextInitial);
    setIsLoaded(false);
  }, [thumbnailUrl, fallbackUrl]);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [currentSrc]);

  const handleImageError = () => {
    if (fallbackUrl && currentSrc !== fallbackUrl) {
      setCurrentSrc(fallbackUrl);
      setIsLoaded(false);
    } else {
      setExhausted(true);
      setIsLoaded(true);
    }
  };

  const Icon = getCategoryIcon(category, name);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#F5F5F7] select-none after:pointer-events-none after:absolute after:inset-0 after:ring-1 after:ring-black/[0.04] after:ring-inset ${className}`}
    >
      {currentSrc && !exhausted ? (
        <>
          {!isLoaded && (
            <div aria-hidden="true" className="fm-skeleton absolute inset-0" />
          )}
          <img
            ref={imgRef}
            src={currentSrc}
            alt={name}
            loading="lazy"
            decoding="async"
            onLoad={() => setIsLoaded(true)}
            onError={handleImageError}
            className={`h-full w-full object-cover transition-opacity duration-200 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            } ${
              zoomOnHover
                ? 'fm-photo-zoom transition-transform duration-300 ease-out group-hover:scale-[1.03]'
                : ''
            }`}
          />
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#1D1D1F] shadow-2xs">
            <Icon className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
          </div>
          {(brand || category) && (
            <span className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
              {brand ?? category}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
