import { Preferences } from '@capacitor/preferences';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { api, ApiError, setStoredToken, type ApiUser } from '@/services/api';

const USER_KEY = 'auth_user';
const CREDENTIALS_KEY = 'remembered_credentials';

interface RememberedCredentials {
  email: string;
  password: string;
}

function validationMessage(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('errors' in data)) {
    return null;
  }

  const errors = (data as { errors?: Record<string, string[]> }).errors;
  const first = errors ? Object.values(errors)[0]?.[0] : undefined;

  return first ?? null;
}

async function saveCredentials(email: string, password: string): Promise<void> {
  await Preferences.set({
    key: CREDENTIALS_KEY,
    value: JSON.stringify({ email, password } satisfies RememberedCredentials),
  });
}

async function loadCredentials(): Promise<RememberedCredentials | null> {
  const { value } = await Preferences.get({ key: CREDENTIALS_KEY });

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as RememberedCredentials;
  } catch {
    return null;
  }
}

async function clearCredentials(): Promise<void> {
  await Preferences.remove({ key: CREDENTIALS_KEY });
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null);
  const user = ref<ApiUser | null>(null);
  const savedEmail = ref<string | null>(null);
  const initialized = ref(false);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const isAuthenticated = computed(() => token.value !== null && user.value !== null);

  async function persistSession(newToken: string, newUser: ApiUser): Promise<void> {
    token.value = newToken;
    user.value = newUser;

    await Promise.all([setStoredToken(newToken), Preferences.set({ key: USER_KEY, value: JSON.stringify(newUser) })]);
  }

  async function restore(): Promise<void> {
    if (initialized.value) {
      return;
    }

    const [storedToken, storedUser, credentials] = await Promise.all([
      Preferences.get({ key: 'jwt_token' }),
      Preferences.get({ key: USER_KEY }),
      loadCredentials(),
    ]);

    savedEmail.value = credentials?.email ?? null;
    token.value = storedToken.value;
    user.value = storedUser.value ? (JSON.parse(storedUser.value) as ApiUser) : null;

    if (token.value) {
      try {
        const { user: freshUser } = await api.me();
        user.value = freshUser;
        await Preferences.set({ key: USER_KEY, value: JSON.stringify(freshUser) });
      } catch {
        await clearSession();
      }
    }

    // No valid session — silently re-authenticate with saved credentials.
    if (!isAuthenticated.value && credentials) {
      try {
        const { token: newToken, user: newUser } = await api.login(credentials.email, credentials.password);
        await persistSession(newToken, newUser);
      } catch {
        await clearCredentials();
      }
    }

    initialized.value = true;
  }

  async function login(email: string, password: string): Promise<void> {
    loading.value = true;
    error.value = null;

    try {
      const { token: newToken, user: newUser } = await api.login(email, password);

      await Promise.all([persistSession(newToken, newUser), saveCredentials(email, password)]);
      savedEmail.value = email;
    } catch (err) {
      error.value =
        err instanceof ApiError
          ? (validationMessage(err.data) ?? 'Login failed. Please try again.')
          : 'Network error. Please try again.';
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function refreshUser(): Promise<void> {
    try {
      const { user: freshUser } = await api.me();
      user.value = freshUser;
      await Preferences.set({ key: USER_KEY, value: JSON.stringify(freshUser) });
    } catch {
      await clearSession();
    }
  }

  async function logout(): Promise<void> {
    try {
      await api.logout();
    } catch {
      // Ignore logout API errors; the local session is cleared regardless.
    }

    await clearSession();
  }

  async function clearSession(): Promise<void> {
    token.value = null;
    user.value = null;
    await Promise.all([setStoredToken(null), Preferences.remove({ key: USER_KEY })]);
  }

  return {
    token,
    user,
    savedEmail,
    initialized,
    loading,
    error,
    isAuthenticated,
    restore,
    login,
    logout,
    refreshUser,
  };
});
