<template>
  <div class="task-card">
    <div class="task-header">
      <div class="task-info">
        <div class="title-row">
          <h2>{{ task.title }}</h2>
          <span class="badge" :class="`badge-${task.priority}`">{{ task.priority }}</span>
          <span class="badge" :class="`badge-status-${task.status}`">{{ task.status }}</span>
          <span v-if="task.reports.length > 0" class="badge badge-reported">Reported</span>
        </div>
        <p v-if="task.description" class="description">{{ task.description }}</p>
        <p class="due">Due {{ formatDate(task.due_date) }}</p>
      </div>

      <ion-button size="small" :fill="task.reports.length > 0 ? 'outline' : 'solid'" @click="$emit('report', task)">
        {{ task.reports.length > 0 ? 'Update report' : 'Submit report' }}
      </ion-button>
    </div>

    <div v-if="task.reports[0]" class="report-box">
      <p class="report-description">{{ task.reports[0].description }}</p>
      <div v-if="task.reports[0].photo_urls.length > 0" class="photos">
        <a
          v-for="(url, index) in task.reports[0].photo_urls"
          :key="index"
          :href="mediaUrl(url)"
          target="_blank"
          rel="noopener"
        >
          <img :src="mediaUrl(url)" :alt="`Report photo ${index + 1}`" />
        </a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IonButton } from '@ionic/vue';

import { mediaUrl, type ApiTask } from '@/services/api';

defineProps<{
  task: ApiTask;
}>();

defineEmits<{
  report: [task: ApiTask];
}>();

function formatDate(date: string | null): string {
  if (!date) {
    return 'No due date';
  }

  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
</script>

<style scoped>
.task-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 1rem;
  padding: 1.25rem;
}

.task-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.task-info {
  min-width: 0;
  flex: 1;
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

h2 {
  margin: 0;
  font-weight: 600;
  color: #0f172a;
}

.badge {
  border-radius: 9999px;
  padding: 0.125rem 0.5rem;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
}

.badge-normal {
  background: #f1f5f9;
  color: #475569;
}

.badge-high {
  background: #fef3c7;
  color: #b45309;
}

.badge-urgent {
  background: #fee2e2;
  color: #b91c1c;
}

.badge-reported {
  background: #d1fae5;
  color: #047857;
}

.badge-status-pending {
  background: #f1f5f9;
  color: #475569;
}

.badge-status-validated {
  background: #d1fae5;
  color: #047857;
}

.badge-status-blocked {
  background: #fee2e2;
  color: #b91c1c;
}

.description {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: #64748b;
}

.due {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
  color: #94a3b8;
}

ion-button {
  flex-shrink: 0;
  --border-radius: 0.5rem;
  height: 2rem;
  font-size: 0.8125rem;
  font-weight: 500;
  text-transform: none;
  margin: 0;
}

ion-button[fill='outline'] {
  --border-color: #cbd5e1;
  --color: #475569;
}

.report-box {
  margin-top: 1rem;
  border-radius: 0.75rem;
  background: #f8fafc;
  padding: 1rem;
}

.report-description {
  margin: 0;
  font-size: 0.875rem;
  color: #475569;
  white-space: pre-wrap;
}

.photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.photos img {
  width: 4rem;
  height: 4rem;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
  object-fit: cover;
}
</style>
