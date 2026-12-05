import '@anonimizator/ui/theme/base.css';
import './site.css';
import { mount } from 'svelte';
import { Tool, createWebEngine, mountThemeSwitch, webPlatform } from '@anonimizator/ui';

mountThemeSwitch();
mount(Tool, {
  target: document.getElementById('tool')!,
  props: { platform: webPlatform, client: createWebEngine() },
});
