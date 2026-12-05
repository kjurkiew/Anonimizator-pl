import '@anonimizator/ui/theme/base.css';
import './site.css';
import { mount } from 'svelte';
import { Restore, mountThemeSwitch, webPlatform } from '@anonimizator/ui';

mountThemeSwitch();
mount(Restore, { target: document.getElementById('restore')!, props: { platform: webPlatform } });
