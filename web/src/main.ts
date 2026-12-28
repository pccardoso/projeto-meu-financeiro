import '@fontsource-variable/geist';
import { createApp } from 'vue';
import App from './App.vue';
import './estilo.css';
import './tema';

createApp(App).mount('#app');
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
