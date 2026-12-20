<template>
  <ion-page>
    <ion-content :fullscreen="true">
      <div class="login-container">
        <div class="brand">
          <div class="logo">
            <ion-icon :icon="listOutline" />
          </div>
          <h1>Taskographer</h1>
          <p>Sign in to manage your team</p>
        </div>

        <form class="card" @submit.prevent="onSubmit">
          <div class="field">
            <label for="email">Email</label>
            <ion-input
              id="email"
              v-model="email"
              type="email"
              placeholder="you@example.com"
              autocomplete="email"
              required
            >
              <ion-icon slot="start" :icon="mailOutline" class="input-icon" />
            </ion-input>
            <p v-if="auth.error" class="field-error">{{ auth.error }}</p>
          </div>

          <div class="field">
            <label for="password">Password</label>
            <ion-input
              id="password"
              v-model="password"
              type="password"
              placeholder="••••••••"
              autocomplete="current-password"
              required
            >
              <ion-icon slot="start" :icon="lockClosedOutline" class="input-icon" />
            </ion-input>
          </div>

          <ion-button type="submit" expand="block" :disabled="auth.loading">
            <ion-spinner v-if="auth.loading" slot="start" name="crescent" />
            {{ auth.loading ? 'Signing in…' : 'Sign in' }}
          </ion-button>
        </form>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonButton, IonContent, IonIcon, IonInput, IonPage, IonSpinner } from '@ionic/vue';
import { listOutline, lockClosedOutline, mailOutline } from 'ionicons/icons';
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();

const email = ref(auth.savedEmail ?? '');
const password = ref('');

async function onSubmit(): Promise<void> {
  try {
    await auth.login(email.value, password.value);
    await router.replace({ name: 'Home' });
  } catch {
    // Error message is already set on the auth store.
  }
}
</script>

<style scoped>
ion-content {
  --background: linear-gradient(160deg, #eef2ff 0%, #f8fafc 45%, #ffffff 100%);
}

.login-container {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100%;
  padding: 1.5rem;
  max-width: 24rem;
  margin: 0 auto;
  width: 100%;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 2rem;
}

.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4rem;
  height: 4rem;
  border-radius: 1.25rem;
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  color: #fff;
  font-size: 1.75rem;
  box-shadow:
    0 20px 25px -5px rgb(79 70 229 / 0.35),
    0 8px 10px -6px rgb(79 70 229 / 0.3);
}

.brand h1 {
  margin: 1rem 0 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #0f172a;
}

.brand p {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: #64748b;
}

.card {
  background: #fff;
  border-radius: 1.25rem;
  padding: 1.75rem;
  box-shadow:
    0 20px 25px -5px rgb(15 23 42 / 0.08),
    0 8px 10px -6px rgb(15 23 42 / 0.06);
  border: 1px solid rgb(226 232 240 / 0.8);
  display: flex;
  flex-direction: column;
  gap: 1.125rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.field label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #334155;
}

ion-input {
  --background: #f8fafc;
  --color: #0f172a;
  --placeholder-color: #94a3b8;
  --padding-start: 2.25rem;
  --padding-end: 0.75rem;
  --padding-top: 0.625rem;
  --padding-bottom: 0.625rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
  font-size: 0.875rem;
  min-height: 2.75rem;
}

ion-input:hover {
  border-color: #cbd5e1;
}

.input-icon {
  color: #94a3b8;
  font-size: 1.125rem;
  margin-inline-start: 0.75rem;
}

ion-input:focus-within {
  border-color: #6366f1;
  box-shadow: 0 0 0 1px #6366f1;
  outline: none;
}

.field-error {
  margin: 0;
  font-size: 0.75rem;
  color: #dc2626;
}

ion-button {
  --background: #4f46e5;
  --background-hover: #6366f1;
  --background-activated: #4638c9;
  --border-radius: 0.5rem;
  height: 2.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  text-transform: none;
  margin-top: 0.5rem;
}
</style>
