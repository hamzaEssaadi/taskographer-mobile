<template>
  <ion-app>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { StatusBar, Style } from '@capacitor/status-bar';
import { IonApp, IonRouterOutlet } from '@ionic/vue';
import { onMounted } from 'vue';

onMounted(() => {
  // Dark status-bar text on the light theme (no-op on web).
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
});
</script>
