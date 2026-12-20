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
        <div class="greeting">
          <div class="avatar">{{ initials }}</div>
          <div>
            <h1>Welcome, {{ auth.user?.full_name ?? auth.user?.name ?? 'there' }}</h1>
            <p class="subtitle">{{ todayLabel }} · Your assigned tasks and reports.</p>
          </div>
        </div>

        <p v-if="loadError" class="load-error">{{ loadError }}</p>

        <div class="section-header">
          <h2>My Tasks</h2>
          <span v-if="tasks.length > 0" class="count-badge">{{ tasks.length }}</span>
        </div>

        <ul class="task-list">
          <li v-for="task in tasks" :key="task.id">
            <TaskCard :task="task" @report="reportTask = $event" @updated="onTaskUpdated" />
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
import { computed, onMounted, ref } from 'vue';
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

const initials = computed(() => {
  const name = auth.user?.full_name ?? auth.user?.name ?? '?';

  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();
});

const todayLabel = computed(() =>
  new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }),
);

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
  border-radius: 0.625rem;
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  color: #fff;
  font-size: 1rem;
  box-shadow: 0 4px 10px -2px rgb(79 70 229 / 0.35);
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

.greeting {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  flex-shrink: 0;
  border-radius: 9999px;
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  color: #fff;
  font-weight: 600;
  font-size: 0.9375rem;
  box-shadow: 0 8px 16px -4px rgb(79 70 229 / 0.35);
}

h1 {
  margin: 0;
  font-size: 1.375rem;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.01em;
}

.subtitle {
  margin: 0.125rem 0 0;
  font-size: 0.8125rem;
  color: #64748b;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  margin-top: 2rem;
}

.section-header h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: #334155;
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.5rem;
  height: 1.5rem;
  padding: 0 0.5rem;
  border-radius: 9999px;
  background: #eef2ff;
  color: #4f46e5;
  font-size: 0.75rem;
  font-weight: 600;
}

.load-error {
  margin-top: 1rem;
  font-size: 0.875rem;
  color: #dc2626;
}

.task-list {
  list-style: none;
  margin: 1rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
}

.empty-state {
  border: 2px dashed #cbd5e1;
  border-radius: 1.25rem;
  background: linear-gradient(180deg, #ffffff, #f8fafc);
  padding: 4rem 1.5rem;
  text-align: center;
}

.empty-icon {
  font-size: 3rem;
  color: #c7d2fe;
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
