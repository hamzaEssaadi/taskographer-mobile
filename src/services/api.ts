import { Preferences } from '@capacitor/preferences';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000/api';

const TOKEN_KEY = 'jwt_token';

export interface ApiUser {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
  employee_type: string | null;
  full_name: string | null;
}

export interface ApiTaskReport {
  id: number;
  description: string;
  photo_urls: string[];
  photo_thumbnails: string[];
  photo_ids: number[];
  audio_urls: string[];
  audio_ids: number[];
  created_at: string | null;
  updated_at: string | null;
}

export type ApiTaskStatus = 'pending' | 'validated' | 'blocked';

export interface ApiTask {
  id: number;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: 'normal' | 'high' | 'urgent';
  status: ApiTaskStatus;
  employee_status: ApiTaskStatus;
  location_lat: number | null;
  location_lng: number | null;
  location_radius: number | null;
  reports: ApiTaskReport[];
}

export interface LoginResponse {
  token: string;
  user: ApiUser;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public data: unknown,
  ) {
    super(`API request failed with status ${status}`);
    this.name = 'ApiError';
  }
}

export const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

/**
 * Rewrite media URLs that point at localhost so they work on a device/emulator.
 */
export function mediaUrl(url: string): string {
  try {
    const parsed = new URL(url);

    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return `${API_ORIGIN}${parsed.pathname}${parsed.search}`;
    }

    return url;
  } catch {
    return url;
  }
}

export async function getStoredToken(): Promise<string | null> {
  const { value } = await Preferences.get({ key: TOKEN_KEY });

  return value;
}

export async function setStoredToken(token: string | null): Promise<void> {
  if (token === null) {
    await Preferences.remove({ key: TOKEN_KEY });
  } else {
    await Preferences.set({ key: TOKEN_KEY, value: token });
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = await getStoredToken();
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body:
      options.body === undefined ? undefined : isFormData ? (options.body as FormData) : JSON.stringify(options.body),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, data);
  }

  return data as T;
}

export const api = {
  login(email: string, password: string): Promise<LoginResponse> {
    return request<LoginResponse>('/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  me(): Promise<{ user: ApiUser }> {
    return request<{ user: ApiUser }>('/me');
  },

  logout(): Promise<{ message: string }> {
    return request<{ message: string }>('/logout', { method: 'POST' });
  },

  tasks(): Promise<{ tasks: ApiTask[] }> {
    return request<{ tasks: ApiTask[] }>('/tasks');
  },

  updateStatus(taskId: number, status: ApiTaskStatus): Promise<{ task: ApiTask }> {
    return request<{ task: ApiTask }>(`/tasks/${taskId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  submitReport(
    taskId: number,
    data: { description: string; photos?: File[]; audios?: File[] },
  ): Promise<{ message: string; task: ApiTask }> {
    const formData = new FormData();
    formData.append('description', data.description);

    for (const photo of data.photos ?? []) {
      formData.append('photos[]', photo);
    }

    for (const audio of data.audios ?? []) {
      formData.append('audios[]', audio);
    }

    return request<{ message: string; task: ApiTask }>(`/tasks/${taskId}/report`, {
      method: 'POST',
      body: formData,
    });
  },

  deleteReportPhoto(taskId: number, mediaId: number): Promise<{ message: string; task: ApiTask }> {
    return request<{ message: string; task: ApiTask }>(`/tasks/${taskId}/report/photos/${mediaId}`, {
      method: 'DELETE',
    });
  },

  deleteReportAudio(taskId: number, mediaId: number): Promise<{ message: string; task: ApiTask }> {
    return request<{ message: string; task: ApiTask }>(`/tasks/${taskId}/report/audios/${mediaId}`, {
      method: 'DELETE',
    });
  },
};
