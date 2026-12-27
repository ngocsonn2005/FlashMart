import { useEffect, useState } from 'react';
import { Headphones, Keyboard, Laptop, Package, Smartphone } from 'lucide-react';

interface ProductVisualProps {
  name: string;
  category: string;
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
  if (slug && SLUG_FALLBACK_PHOTOS[slug.toLowerCase()]) {
    return SLUG_FALLBACK_PHOTOS[slug.toLowerCase()];
  }

  const hay = `${category ?? ''} ${name ?? ''}`.toLowerCase();
  if (hay.includes('iphone') || hay.includes('galaxy') || hay.includes('phone') || hay.includes('mobile')) {
    return CATEGORY_FALLBACK_PHOTOS.smartphones;
  }
  if (hay.includes('macbook') || hay.includes('laptop') || hay.includes('pc')) {
    return CATEGORY_FALLBACK_PHOTOS.laptops;
  }
  if (hay.includes('sony') || hay.includes('audio') || hay.includes('headphone') || hay.includes('xm5')) {
    return CATEGORY_FALLBACK_PHOTOS.audio;
  }
  if (hay.includes('keychron') || hay.includes('keyboard') || hay.includes('accessor')) {
    return CATEGORY_FALLBACK_PHOTOS.accessories;
  }
  return null;
}

function getCategoryIcon(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes('phone') || lower.includes('mobile')) return Smartphone;
  if (lower.includes('laptop') || lower.includes('pc')) return Laptop;
  if (lower.includes('audio') || lower.includes('headphone')) return Headphones;
  if (lower.includes('accessor') || lower.includes('keyboard')) return Keyboard;
  return Package;
}

export function ProductVisual({
  name,
  category,
  slug,
  brand,
  thumbnailUrl,
  className = 'aspect-[4/3]',
  zoomOnHover = true,
}: ProductVisualProps) {
  const fallbackUrl = resolveFallbackPhoto(slug, category, name);
  const initialUrl =
    thumbnailUrl && !thumbnailUrl.includes('cdn.flashmart.dev')
      ? thumbnailUrl
      : fallbackUrl;

  const [currentSrc, setCurrentSrc] = useState<string | null>(initialUrl);
  const [exhausted, setExhausted] = useState<boolean>(!initialUrl);

  useEffect(() => {
    const nextInitial =
      thumbnailUrl && !thumbnailUrl.includes('cdn.flashmart.dev')
        ? thumbnailUrl
        : fallbackUrl;
    setCurrentSrc(nextInitial);
    setExhausted(!nextInitial);
  }, [thumbnailUrl, fallbackUrl]);

  const handleImageError = () => {
    if (fallbackUrl && currentSrc !== fallbackUrl) {
      setCurrentSrc(fallbackUrl);
    } else {
      setExhausted(true);
    }
  };

  const Icon = getCategoryIcon(category);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#F5F5F7] ${className}`}
    >
      {currentSrc && !exhausted ? (
        <img
          src={currentSrc}
          alt={name}
          loading="lazy"
          onError={handleImageError}
          className={`h-full w-full object-cover ${
            zoomOnHover ? 'transition-transform duration-300 ease-out group-hover:scale-105' : ''
          }`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-neutral-200 bg-white text-[#1D1D1F]">
            <Icon className="h-7 w-7 stroke-[1.75]" />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
            {brand ?? category}
          </span>
        </div>
      )}
    </div>
  );
}
