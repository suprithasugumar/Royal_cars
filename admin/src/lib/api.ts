import type {
  AdminStats,
  Car,
  CarPhoto,
  CarSpinFrame,
  CarStatus,
  CarWritePayload,
  Enquiry,
  EnquiryStatus,
  PaginatedResponse,
  ShowroomSettings,
  StaffUser,
} from './types';

const configuredApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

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

export function resolvePhotoSrcSet(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  const resolved = resolveAssetUrl(url);
  if (!/-800w\.webp(\?.*)?$/i.test(resolved)) return undefined;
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
  const isFormData = init?.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'X-Requested-With': 'fetch',
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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

// Auth
export function loginStaff(email: string, password: string, rememberMe = true) {
  return requestJson<{ staff: StaffUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, rememberMe }),
  });
}

export function logoutStaff() {
  return requestJson<{ ok: boolean }>('/auth/logout', {
    method: 'POST',
  });
}

export function fetchCurrentStaff() {
  return requestJson<{ staff: StaffUser }>('/auth/me');
}

export function updateStaffEmail(newEmail: string, currentPassword: string) {
  return requestJson<{ staff: StaffUser }>('/auth/email', {
    method: 'PATCH',
    body: JSON.stringify({ newEmail, currentPassword }),
  });
}

export function updateStaffPassword(currentPassword: string, newPassword: string) {
  return requestJson<{ ok: boolean; message: string }>('/auth/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// Stats
export async function fetchAdminStats(): Promise<AdminStats> {
  const res = await requestJson<{ data: AdminStats }>('/admin/stats');
  return res.data;
}

// Cars
export function fetchAdminCars(params: {
  status?: 'ALL' | 'AVAILABLE' | 'SOLD';
  fuel?: string;
  search?: string;
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params.status && params.status !== 'ALL') sp.set('status', params.status);
  if (params.fuel) sp.set('fuel', params.fuel);
  if (params.search) sp.set('search', params.search);
  if (params.sort) sp.set('sort', params.sort);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return requestJson<PaginatedResponse<Car>>(`/admin/cars${qs ? `?${qs}` : ''}`);
}

export async function fetchAdminCarById(id: string): Promise<Car> {
  const res = await requestJson<{ data: Car }>(`/admin/cars/${encodeURIComponent(id)}`);
  return res.data;
}

export async function createAdminCar(payload: CarWritePayload): Promise<Car> {
  const res = await requestJson<{ data: Car }>('/admin/cars', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminCar(
  id: string,
  payload: Partial<CarWritePayload>
): Promise<Car> {
  const res = await requestJson<{ data: Car }>(`/admin/cars/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export function deleteAdminCar(id: string) {
  return requestJson<{ ok: boolean }>(`/admin/cars/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function toggleAdminCarStatus(
  id: string,
  status: CarStatus
): Promise<Car> {
  const res = await requestJson<{ data: Car }>(
    `/admin/cars/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
  return res.data;
}

export function bulkUpdateCarStatus(ids: string[], status: CarStatus) {
  return requestJson<{ ok: boolean; count: number }>('/admin/cars/bulk-status', {
    method: 'PATCH',
    body: JSON.stringify({ ids, status }),
  });
}

export function bulkDeleteCars(ids: string[]) {
  return requestJson<{ ok: boolean; count: number }>('/admin/cars/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

// Photos
export async function uploadCarPhotos(
  carId: string,
  files: File[]
): Promise<CarPhoto[]> {
  const form = new FormData();
  for (const file of files) {
    form.append('photos', file);
  }
  const res = await requestJson<{ data: CarPhoto[] }>(
    `/admin/cars/${encodeURIComponent(carId)}/photos`,
    {
      method: 'POST',
      body: form,
    }
  );
  return res.data;
}

export function deleteCarPhoto(carId: string, photoId: string) {
  return requestJson<{ ok: boolean }>(
    `/admin/cars/${encodeURIComponent(carId)}/photos/${encodeURIComponent(photoId)}`,
    { method: 'DELETE' }
  );
}

export async function reorderCarPhotos(
  carId: string,
  photoIds: string[]
): Promise<CarPhoto[]> {
  const res = await requestJson<{ data: CarPhoto[] }>(
    `/admin/cars/${encodeURIComponent(carId)}/photos/order`,
    {
      method: 'PATCH',
      body: JSON.stringify({ photoIds }),
    }
  );
  return res.data;
}

// 360 Spin Frames, Walkaround Video & GLB 3D Model
export async function uploadSpinFrames(
  carId: string,
  files: File[],
  mode: 'replace' | 'append' = 'replace'
): Promise<CarSpinFrame[]> {
  const form = new FormData();
  for (const file of files) {
    form.append('frames', file);
  }
  const res = await requestJson<{ data: CarSpinFrame[] }>(
    `/admin/cars/${encodeURIComponent(carId)}/spin-frames?mode=${mode}`,
    {
      method: 'POST',
      body: form,
    }
  );
  return res.data;
}

export async function reorderSpinFrames(
  carId: string,
  frameIds: string[]
): Promise<CarSpinFrame[]> {
  const res = await requestJson<{ data: CarSpinFrame[] }>(
    `/admin/cars/${encodeURIComponent(carId)}/spin-frames/order`,
    {
      method: 'PATCH',
      body: JSON.stringify({ frameIds }),
    }
  );
  return res.data;
}

export function deleteSpinFrames(carId: string) {
  return requestJson<{ ok: boolean }>(
    `/admin/cars/${encodeURIComponent(carId)}/spin-frames`,
    { method: 'DELETE' }
  );
}

export async function uploadSpinVideo(
  carId: string,
  videoFile: File
): Promise<CarSpinFrame[]> {
  const form = new FormData();
  form.append('video', videoFile);
  const res = await requestJson<{ data: CarSpinFrame[]; spinFrameCount: number }>(
    `/admin/cars/${encodeURIComponent(carId)}/spin-video`,
    {
      method: 'POST',
      body: form,
    }
  );
  return res.data;
}

export async function uploadModelGlb(
  carId: string,
  glbFile: File
): Promise<{ modelGlbUrl: string }> {
  const form = new FormData();
  form.append('model', glbFile);
  const res = await requestJson<{ data: { modelGlbUrl: string } }>(
    `/admin/cars/${encodeURIComponent(carId)}/model`,
    {
      method: 'POST',
      body: form,
    }
  );
  return res.data;
}

export function deleteModelGlb(carId: string) {
  return requestJson<{ ok: boolean }>(
    `/admin/cars/${encodeURIComponent(carId)}/model`,
    { method: 'DELETE' }
  );
}

// Enquiries
export function fetchAdminEnquiries(params: {
  filter?: 'all' | 'new' | 'contacted';
  page?: number;
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params.filter) sp.set('filter', params.filter);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return requestJson<PaginatedResponse<Enquiry>>(
    `/admin/enquiries${qs ? `?${qs}` : ''}`
  );
}

export async function updateEnquiryStatus(
  id: string,
  status: EnquiryStatus
): Promise<Enquiry> {
  const res = await requestJson<{ data: Enquiry }>(
    `/admin/enquiries/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
  return res.data;
}

// Settings
export async function fetchAdminSettings(): Promise<ShowroomSettings> {
  const res = await requestJson<{ data: ShowroomSettings }>('/admin/settings');
  return res.data;
}

export async function updateAdminSettings(
  payload: Omit<ShowroomSettings, 'id'>
): Promise<ShowroomSettings> {
  const res = await requestJson<{ data: ShowroomSettings }>('/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}
