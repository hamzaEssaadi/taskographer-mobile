<template>
  <div class="task-card" :class="`card-status-${task.status}`">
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
    </div>

    <div v-if="task.reports[0]" class="report-box">
      <p class="report-description">{{ task.reports[0].description }}</p>
      <div v-if="task.reports[0].photo_thumbnails.length > 0" class="photos">
        <div v-for="(url, index) in task.reports[0].photo_thumbnails" :key="index" class="thumb">
          <a :href="mediaUrl(task.reports[0].photo_urls[index] ?? url)" target="_blank" rel="noopener">
            <img :src="mediaUrl(url)" :alt="`Report photo ${index + 1}`" />
          </a>
          <button
            v-if="task.reports[0].photo_ids[index]"
            type="button"
            class="thumb-remove"
            :disabled="removingPhoto"
            @click="removePhoto(index)"
          >
            <ion-icon :icon="closeCircle" />
          </button>
        </div>
      </div>

      <div v-if="task.reports[0].audio_urls.length > 0" class="audios">
        <div v-for="(url, index) in task.reports[0].audio_urls" :key="index" class="audio-item">
          <audio controls preload="none" :src="mediaUrl(url)" />
          <button
            v-if="task.reports[0].audio_ids[index]"
            type="button"
            class="audio-remove"
            :disabled="removingAudio"
            @click="removeAudio(index)"
          >
            <ion-icon :icon="closeCircle" />
          </button>
        </div>
      </div>
    </div>

    <ion-button expand="block" class="report-button" @click="$emit('report', task)">
      <ion-icon slot="start" :icon="task.reports.length > 0 ? createOutline : cloudUploadOutline" />
      {{ task.reports.length > 0 ? 'Update report' : 'Submit report' }}
    </ion-button>
  </div>
</template>

<script setup lang="ts">
import { IonButton, IonIcon } from '@ionic/vue';
import { cloudUploadOutline, closeCircle, createOutline } from 'ionicons/icons';
import { ref } from 'vue';

import { api, mediaUrl, type ApiTask } from '@/services/api';

const props = defineProps<{
  task: ApiTask;
}>();

const emit = defineEmits<{
  report: [task: ApiTask];
  updated: [task: ApiTask];
}>();

const removingPhoto = ref(false);
const removingAudio = ref(false);

async function removePhoto(index: number): Promise<void> {
  const mediaId = props.task.reports[0]?.photo_ids[index];

  if (mediaId === undefined || removingPhoto.value) {
    return;
  }

  removingPhoto.value = true;

  try {
    const { task: updated } = await api.deleteReportPhoto(props.task.id, mediaId);
    emit('updated', updated);
  } finally {
    removingPhoto.value = false;
  }
}

async function removeAudio(index: number): Promise<void> {
  const mediaId = props.task.reports[0]?.audio_ids[index];

  if (mediaId === undefined || removingAudio.value) {
    return;
  }

  removingAudio.value = true;

  try {
    const { task: updated } = await api.deleteReportAudio(props.task.id, mediaId);
    emit('updated', updated);
  } finally {
    removingAudio.value = false;
  }
}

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
  border-left: 4px solid #cbd5e1;
  border-radius: 1rem;
  padding: 1.25rem;
  box-shadow:
    0 1px 2px rgb(15 23 42 / 0.05),
    0 4px 12px -2px rgb(15 23 42 / 0.06);
}

.card-status-pending {
  border-left-color: #f59e0b;
}

.card-status-validated {
  border-left-color: #10b981;
}

.card-status-blocked {
  border-left-color: #ef4444;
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
  background: #dbeafe;
  color: #1d4ed8;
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
  background: #fef3c7;
  color: #b45309;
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

.report-box {
  margin-top: 1rem;
  border-radius: 0.75rem;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  padding: 1rem;
}

.report-description {
  margin: 0;
  font-size: 0.875rem;
  color: #475569;
  white-space: pre-wrap;
}

.report-button {
  --background: #4f46e5;
  --background-hover: #6366f1;
  --background-activated: #4638c9;
  --border-radius: 0.75rem;
  height: 2.75rem;
  margin: 1.125rem 0 0;
  font-size: 0.875rem;
  font-weight: 600;
  text-transform: none;
  letter-spacing: 0.01em;
  box-shadow: 0 4px 12px -2px rgb(79 70 229 / 0.35);
}

.photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.photos .thumb {
  position: relative;
  width: 4rem;
  height: 4rem;
}

.photos .thumb a {
  display: block;
  width: 100%;
  height: 100%;
}

.photos img {
  width: 100%;
  height: 100%;
  border-radius: 0.5rem;
  border: 1px solid #e2e8f0;
  object-fit: cover;
}

.thumb-remove {
  position: absolute;
  top: -0.375rem;
  right: -0.375rem;
  display: flex;
  color: #dc2626;
  background: #fff;
  border-radius: 50%;
  font-size: 1.25rem;
  line-height: 1;
  padding: 0;
}

.audios {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.audio-item {
  position: relative;
  display: flex;
  align-items: center;
  border: 1px solid #e2e8f0;
  border-radius: 0.5rem;
  background: #fff;
  padding: 0.5rem 2rem 0.5rem 0.5rem;
}

.audio-item audio {
  flex: 1;
  height: 2rem;
}

.audio-remove {
  position: absolute;
  top: -0.375rem;
  right: -0.375rem;
  display: flex;
  color: #dc2626;
  background: #fff;
  border-radius: 50%;
  font-size: 1.25rem;
  line-height: 1;
  padding: 0;
}
</style>
