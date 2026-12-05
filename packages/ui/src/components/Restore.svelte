<script lang="ts">
  import { InvalidMapError, readMap, restore, WrongPasswordError } from '@anonimizator/core';
  import {
    BROWSER_LIMITS,
    DEFAULT_OFFICE_OPTIONS,
    decodeText,
    readDocument,
  } from '@anonimizator/formats';
  import { pluralize, t } from '../i18n';
  import type { Platform } from '../platform';

  let { platform }: { platform: Platform } = $props();

  let answer = $state('');
  let mapText = $state('');
  let mapName = $state('');
  let password = $state('');
  let output = $state('');
  let summary = $state('');
  let unknownMsg = $state('');
  let error = $state('');
  let copied = $state('');

  async function onAnswerFile(ev: Event) {
    const el = ev.currentTarget as HTMLInputElement;
    const f = el.files?.[0];
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (/\.(docx|odt)$/i.test(f.name)) {
      const { model } = await readDocument(f.name, bytes, {
        ...DEFAULT_OFFICE_OPTIONS,
        limits: BROWSER_LIMITS,
      });
      answer = model.segments.map((s) => s.text).join('\n\n');
    } else {
      answer = decodeText(bytes).text;
    }
    el.value = '';
  }

  async function onMapFile(ev: Event) {
    const el = ev.currentTarget as HTMLInputElement;
    const f = el.files?.[0];
    if (!f) return;
    mapText = await f.text();
    mapName = f.name;
  }

  async function submit(ev: Event) {
    ev.preventDefault();
    error = '';
    output = '';
    summary = '';
    unknownMsg = '';
    if (!mapText) {
      error = t('restore.needMap');
      return;
    }
    try {
      const map = await readMap(mapText, password || undefined);
      const r = restore(answer, map);
      output = r.text;
      summary = t('restore.result', {
        n: r.restored,
        markers: pluralize('restore.markers', r.restored),
      });
      if (r.unknown.length) {
        unknownMsg = t('restore.unknown', {
          k: r.unknown.length,
          markers: pluralize('restore.unknownMarkers', r.unknown.length),
          list: r.unknown.join(', '),
        });
      }
    } catch (e) {
      if (e instanceof WrongPasswordError) error = t('restore.wrongPassword');
      else if (e instanceof InvalidMapError) error = t('restore.invalidMap');
      else error = t('restore.invalidMap');
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(output);
    copied = t('step4.copied', {
      n: output.length,
      chars: pluralize('step4.chars', output.length),
    });
  }

  async function save() {
    await platform.save({
      name: 'odpowiedz-przywrocona.txt',
      bytes: new TextEncoder().encode(output),
      mime: 'text/plain;charset=utf-8',
    });
  }
</script>

<form class="restore" onsubmit={submit}>
  <label class="field">
    <span>{t('restore.answer')}</span>
    <textarea rows="10" bind:value={answer} data-testid="restore-answer"></textarea>
  </label>
  <label class="field">
    <span class="small">{t('restore.answerFile')}</span>
    <input type="file" accept=".txt,.md,.docx,.odt,text/plain" onchange={onAnswerFile} />
  </label>
  <label class="field">
    <span>{t('restore.map')}</span>
    <input
      type="file"
      accept=".json,application/json"
      onchange={onMapFile}
      data-testid="restore-map"
    />
    {#if mapName}<span class="small muted">{mapName}</span>{/if}
  </label>
  <label class="field">
    <span>{t('restore.password')}</span>
    <input type="password" autocomplete="current-password" bind:value={password} />
  </label>
  <p><button type="submit" class="button">{t('restore.submit')}</button></p>

  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if summary}
    <p class="ok" role="status">{summary}</p>
    {#if unknownMsg}<p class="warn">{unknownMsg}</p>{/if}
    <label class="field">
      <span>{t('restore.output')}</span>
      <textarea rows="10" readonly value={output} data-testid="restore-output"></textarea>
    </label>
    <p class="row">
      <button type="button" class="button secondary" onclick={copy}>{t('restore.copy')}</button>
      <button type="button" class="button secondary" onclick={save}>{t('restore.download')}</button>
      {#if copied}<span class="ok">{copied}</span>{/if}
    </p>
  {/if}
</form>

<style>
  .restore {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space) * 2);
    max-width: 760px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  textarea,
  input[type='password'] {
    font: inherit;
    padding: 10px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    width: 100%;
  }
  textarea {
    font-family: var(--font-mono);
    font-size: var(--mono-size);
    line-height: var(--mono-line);
  }
  .error {
    color: var(--error);
  }
  .ok {
    color: var(--success);
  }
  .row {
    display: flex;
    gap: calc(var(--space) * 2);
    align-items: center;
    flex-wrap: wrap;
  }
</style>
