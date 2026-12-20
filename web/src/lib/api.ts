import type {
  BrandItem,
  CarDetailResponse,
  CarsQueryParams,
  CreateEnquiryPayload,
  CreateSellRequestPayload,
  PaginatedCarsResponse,
  ShowroomSettings,
} from './types';

const configuredApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

// Use relative /api when served with Vite proxy, or explicit VITE_API_URL if provided.
const API_BASE = configuredApiUrl
  ? configuredApiUrl.replace(/\/+$/, '')
  : '/api';

const ASSET_ORIGIN = configuredApiUrl
  ? configuredApiUrl.replace(/\/api\/?$/, '')
  : '';

export function resolveAssetUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${ASSET_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

/**
 * Generates responsive srcset (`400w`, `800w`, `1200w`) for sharp-processed `/uploads/*-800w.webp` photos.
 */
export function resolvePhotoSrcSet(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const resolved = resolveAssetUrl(url);
  if (!/-800w\.webp(\?.*)?$/i.test(resolved)) {
    return undefined;
  }
  return [400, 800, 1200]
    .map((w) => `${resolved.replace(/-800w\.webp(\?.*)?$/i, `-${w}w.webp$1`)} ${w}w`)
    .join(', ');
}

export class ApiError extends Error {
  status: number;
  details?: Record<string, string[]>;

  constructor(status: number, message: string, details?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.error || `Request failed (${res.status})`,
      payload?.details
    );
  }
  return payload as T;
}

export function fetchCars(params: CarsQueryParams = {}): Promise<PaginatedCarsResponse> {
  const searchParams = new URLSearchParams();
  if (params.brand) searchParams.set('brand', params.brand);
  if (params.budgetMin !== undefined) searchParams.set('budgetMin', String(params.budgetMin));
  if (params.budgetMax !== undefined) searchParams.set('budgetMax', String(params.budgetMax));
  if (params.fuel) searchParams.set('fuel', params.fuel);
  if (params.boardType) searchParams.set('boardType', params.boardType);
  if (params.status) searchParams.set('status', params.status);
  if (params.search) searchParams.set('search', params.search);
  if (params.featured !== undefined) searchParams.set('featured', String(params.featured));
  if (params.sort) searchParams.set('sort', params.sort);
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));

  const qs = searchParams.toString();
  return requestJson<PaginatedCarsResponse>(`/cars${qs ? `?${qs}` : ''}`);
}

export function fetchCarById(id: string): Promise<CarDetailResponse> {
  return requestJson<CarDetailResponse>(`/cars/${encodeURIComponent(id)}`);
}

export async function fetchBrands(): Promise<BrandItem[]> {
  const res = await requestJson<{ data: BrandItem[] }>('/brands');
  return res.data;
}

export async function fetchPublicSettings(): Promise<ShowroomSettings> {
  const res = await requestJson<{ data: ShowroomSettings }>('/settings/public');
  return res.data;
}

export function postEnquiry(payload: CreateEnquiryPayload) {
  return requestJson<{ data: { id: string } }>('/enquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function postSellRequest(payload: CreateSellRequestPayload) {
  return requestJson<{
    data: {
      enquiry: { id: string };
      sellRequest: {
        id: string;
        brandModel: string;
        registrationNumber: string;
        ownerName: string;
      };
    };
  }>(
    '/sell-requests',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}
