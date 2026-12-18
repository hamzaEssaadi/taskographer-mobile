<template>
  <ion-page>
    <ion-header :translucent="true">
      <ion-toolbar>
        <div class="header-inner">
          <div class="brand">
            <div class="logo">
              <ion-icon :icon="listOutline" />
            </div>
            <span class="brand-name">Taskographer</span>
          </div>
          <ion-button fill="clear" class="logout-button" @click="onLogout">
            <ion-icon slot="icon-only" :icon="logOutOutline" />
          </ion-button>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content :fullscreen="true">
      <ion-refresher slot="fixed" @ion-refresh="onRefresh">
        <ion-refresher-content />
      </ion-refresher>

      <ion-spinner v-if="loading && tasks.length === 0" class="page-spinner" name="crescent" />

      <main v-else class="page">
        <h1>Welcome, {{ auth.user?.full_name ?? auth.user?.name ?? 'there' }}</h1>
        <p class="subtitle">Your assigned tasks and reports.</p>

        <p v-if="loadError" class="load-error">{{ loadError }}</p>

        <ul class="task-list">
          <li v-for="task in tasks" :key="task.id">
            <TaskCard :task="task" @report="reportTask = $event" />
          </li>

          <li v-if="!loading && tasks.length === 0" class="empty-state">
            <ion-icon :icon="listOutline" class="empty-icon" />
            <h2>No tasks assigned</h2>
            <p>When a supervisor assigns you a task, it will appear here.</p>
          </li>
        </ul>
      </main>

      <ReportModal :task="reportTask" @close="reportTask = null" @submitted="onTaskUpdated" @updated="onTaskUpdated" />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonToolbar,
  type RefresherCustomEvent,
} from '@ionic/vue';
import { listOutline, logOutOutline } from 'ionicons/icons';
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import ReportModal from '@/components/ReportModal.vue';
import TaskCard from '@/components/TaskCard.vue';
import { api, ApiError, type ApiTask } from '@/services/api';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();

const tasks = ref<ApiTask[]>([]);
const loading = ref(false);
const loadError = ref<string | null>(null);
const reportTask = ref<ApiTask | null>(null);

async function loadTasks(): Promise<void> {
  loading.value = true;
  loadError.value = null;

  try {
    const { tasks: loaded } = await api.tasks();
    tasks.value = loaded;
  } catch (err) {
    loadError.value =
      err instanceof ApiError ? 'Could not load tasks. Pull down to retry.' : 'Network error. Pull down to retry.';
  } finally {
    loading.value = false;
  }
}

function onTaskUpdated(updated: ApiTask): void {
  const index = tasks.value.findIndex((task) => task.id === updated.id);

  if (index === -1) {
    tasks.value.unshift(updated);
  } else {
    tasks.value[index] = updated;
  }
}

async function onRefresh(event: RefresherCustomEvent): Promise<void> {
  await Promise.all([auth.refreshUser(), loadTasks()]);
  await event.target.complete();
}

async function onLogout(): Promise<void> {
  await auth.logout();
  await router.replace({ name: 'Login' });
}

onMounted(loadTasks);
</script>

<style scoped>
.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0 0.75rem;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.5rem;
  background: #4f46e5;
  color: #fff;
  font-size: 1rem;
}

.brand-name {
  font-weight: 600;
  color: #0f172a;
  font-size: 1rem;
}

ion-toolbar {
  --border-width: 0 0 1px 0;
  --border-color: #e2e8f0;
  --padding-start: 0;
  --padding-end: 0;
}

.logout-button {
  --color: #94a3b8;
  margin: 0;
}

.page {
  padding: 2rem 1.5rem;
  max-width: 64rem;
  margin: 0 auto;
}

.page-spinner {
  display: block;
  margin: 4rem auto;
  color: #4f46e5;
}

h1 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 600;
  color: #0f172a;
}

.subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: #64748b;
}

.load-error {
  margin-top: 1rem;
  font-size: 0.875rem;
  color: #dc2626;
}

.task-list {
  list-style: none;
  margin: 2rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.empty-state {
  border: 2px dashed #cbd5e1;
  border-radius: 1rem;
  background: #fff;
  padding: 4rem 1.5rem;
  text-align: center;
}

.empty-icon {
  font-size: 2.5rem;
  color: #cbd5e1;
}

.empty-state h2 {
  margin: 1rem 0 0;
  font-weight: 600;
  color: #334155;
}

.empty-state p {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: #94a3b8;
}
</style>
