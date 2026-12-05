import { t } from './i18n';

type Choice = 'light' | 'dark' | 'system';
const KEY = 'anonimizator.theme';

function stored(): Choice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function apply(choice: Choice) {
  if (choice === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', choice);
}

/** Applies the stored theme. Only the choice is stored, never document content. */
export function initTheme(): void {
  apply(stored());
}

/** Fills every [data-theme-switch] element with three buttons. */
export function mountThemeSwitch(): void {
  for (const host of Array.from(document.querySelectorAll<HTMLElement>('[data-theme-switch]'))) {
    host.textContent = '';
    host.classList.add('theme-switch');
    const label = document.createElement('span');
    label.textContent = `${t('theme.label')}:`;
    host.append(label);
    for (const c of ['light', 'dark', 'system'] as Choice[]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = t(`theme.${c}`);
      b.setAttribute('aria-pressed', String(stored() === c));
      b.addEventListener('click', () => {
        try {
          if (c === 'system') localStorage.removeItem(KEY);
          else localStorage.setItem(KEY, c);
        } catch {
          /* storage blocked: apply for this page only */
        }
        apply(c);
        host
          .querySelectorAll('button')
          .forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      });
      host.append(b);
    }
  }
}
