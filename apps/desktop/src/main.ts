import '@anonimizator/ui/theme/base.css';
import './desktop.css';
import { mount } from 'svelte';
import { Tool, createWebEngine, t } from '@anonimizator/ui';
import { desktopPlatform } from './platform';
import { getVersion } from '@tauri-apps/api/app';

mount(Tool, {
  target: document.getElementById('tool')!,
  props: { platform: desktopPlatform, client: createWebEngine() },
});

getVersion()
  .then(
    (v) =>
      (document.getElementById('version')!.textContent =
        `Anonimizator ${v} · licencja Apache 2.0 ·`),
  )
  .catch(() => undefined);
const updates = document.getElementById('updates')!;
updates.textContent = t('desktop.checkUpdates');
updates.addEventListener('click', () => void desktopPlatform.openReleases?.());
