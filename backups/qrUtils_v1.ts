import type { QRCodeToDataURLOptions } from 'qrcode';

export const QR_DOWNLOAD_WIDTH_PX = 800;

export const QR_PRINT_OPTIONS: QRCodeToDataURLOptions = {
  width: QR_DOWNLOAD_WIDTH_PX,
  margin: 4,
  errorCorrectionLevel: 'H',
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
};

export const normalizeOriginUrl = (origin?: string | null): string => {
  const raw = (origin || '').trim();
  if (!raw) {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin.replace(/\/+$/, '');
    }
    return '';
  }
  return raw.replace(/\/+$/, '');
};

export const buildMesaShareUrl = (origin?: string | null, chefId?: string | null): string => {
  const baseOrigin = normalizeOriginUrl(origin);
  if (!baseOrigin) return '';
  const cleanChefId = (chefId || '').trim();
  if (!cleanChefId) {
    return baseOrigin;
  }
  return `${baseOrigin}/?chef=${encodeURIComponent(cleanChefId)}`;
};

export const resolveQueryChefId = (search?: string | null): string | null => {
  const raw = (search ?? (typeof window !== 'undefined' ? window.location.search : '')).trim();
  if (!raw) return null;
  try {
    const params = new URLSearchParams(raw.startsWith('?') ? raw : `?${raw}`);
    const chefId = (params.get('chef') || '').trim();
    return chefId || null;
  } catch {
    return null;
  }
};

export const buildQrDownloadFilename = (target: 'mesa' | 'chef', chefName?: string | null): string => {
  if (target === 'chef' && chefName) {
    const slug = chefName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    if (slug) {
      return `mesa-chef-${slug}-qr.png`;
    }
  }
  return target === 'chef' ? 'mesa-vetrina-cuoco-qr.png' : 'mesa-app-qr.png';
};

export const copyTextWithFallback = async (text: string): Promise<boolean> => {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }
  return false;
};

export const shareUrlWithFallback = async (params: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> => {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return 'shared';
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall back to copy below on non-cancel failures
    }
  }
  const copied = await copyTextWithFallback(params.url);
  return copied ? 'copied' : 'failed';
};
