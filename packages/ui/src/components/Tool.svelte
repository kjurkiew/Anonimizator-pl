<script lang="ts">
  import {
    AI_CHAT_PRESET,
    emptyList,
    InvalidListError,
    isEncryptedList,
    listToDecisions,
    mergeList,
    readList,
    serializeList,
    WrongPasswordError,
    type BatchResult,
    type ConfidentialMark,
    type CustomList,
    type Decision,
    type EntityType,
    type FileNameMode,
    type Leak,
    type MarkerStyle,
    type Mode,
    type Profile,
    type Warning,
  } from '@anonimizator/core';
  import { onMount, tick } from 'svelte';
  import { pluralize, t } from '../i18n';
  import { newId, type InputFile, type Platform } from '../platform';
  import { WorkerError, type EngineClient } from '../worker/client';
  import type { ReadOutcome } from '../worker/protocol';
  import EntityPanel from './EntityPanel.svelte';
  import Preview from './Preview.svelte';

  interface Props {
    platform: Platform;
    client: EngineClient;
  }
  let { platform, client }: Props = $props();

  type Status = 'loading' | 'ready' | 'failed';
  let status: Status = $state('loading');
  let files: InputFile[] = $state([]);
  let outcomes: ReadOutcome[] = $state([]);
  let busy: '' | 'reading' | 'searching' = $state('');
  let result: BatchResult | undefined = $state();
  let ids: string[] = $state([]);
  let decisions: Decision[] = $state([]);
  let docIndex = $state(0);
  let dragOver = $state(false);
  let notice = $state('');
  let error = $state('');
  let password = $state('');
  let showPanel = $state(false);
  let downloaded = $state(false);

  // Settings
  let mode: Mode = $state('anonymize');
  // "ai" is a preset on top of the strict profile (ADR 0007).
  let preset: 'standard' | 'strict' | 'ai' = $state('standard');
  const profile: Profile = $derived(preset === 'standard' ? 'standard' : 'strict');
  let marker: MarkerStyle = $state('tag');
  let replaceCaseNumbers = $state(false);
  let keepYear = $state(false);
  let hideAmounts = $state(false);
  let hideParameters = $state(false);
  let fileName: FileNameMode = $state('replace');

  // Custom list: phrases to hide or ignore, kept in memory until saved to a file (ADR 0008).
  let list: CustomList = $state(emptyList());
  let listPassword = $state('');
  let pendingList = $state('');
  let listInput: HTMLInputElement | undefined = $state();

  // Selection in the output preview, for copying a fragment.
  let outputEl: HTMLElement | undefined = $state();
  let selectedText = $state('');
  let removeImages = $state(false);
  let acceptChanges = $state(true);
  let removeComments = $state(true);
  let pdfOutput: 'txt' | 'docx' | 'pdf' = $state('txt');

  let fileInput: HTMLInputElement | undefined = $state();
  let exportHeading: HTMLHeadingElement | undefined = $state();
  // A settings change while a search is running is applied right after it.
  let rerun = false;

  // Phones and tablets cannot drag files, so the picker is the main action there.
  const touch =
    typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;

  const step = $derived(!result ? 1 : 2);
  const entityMap = $derived(new Map((result?.entities ?? []).map((e) => [e.key, e])));
  const leaks: Leak[] = $derived((result?.documents ?? []).flatMap((d) => d.leaks));
  const hasPdf = $derived(outcomes.some((o) => 'format' in o && o.format === 'pdf'));
  const hasOffice = $derived(
    outcomes.some((o) => 'format' in o && (o.format === 'docx' || o.format === 'odt')),
  );
  const blocked = $derived(leaks.length > 0);
  const confidential: Array<ConfidentialMark & { doc: string }> = $derived(
    (result?.documents ?? []).flatMap((d) => d.confidential.map((m) => ({ ...m, doc: d.name }))),
  );

  function choosePreset(p: 'standard' | 'strict' | 'ai') {
    preset = p;
    hideAmounts = p !== 'standard';
    if (p === 'ai') {
      marker = AI_CHAT_PRESET.marker ?? 'tag';
      replaceCaseNumbers = AI_CHAT_PRESET.replaceCaseNumbers ?? true;
      hideParameters = AI_CHAT_PRESET.hideParameters ?? false;
      fileName = AI_CHAT_PRESET.fileName ?? 'replace';
    }
  }

  function onSelectionChange() {
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed || !outputEl) {
      selectedText = '';
      return;
    }
    const inside = (n: Node | null) => !!n && outputEl!.contains(n);
    selectedText = inside(sel.anchorNode) && inside(sel.focusNode) ? sel.toString() : '';
  }

  onMount(() => {
    document.addEventListener('selectionchange', onSelectionChange);
    client
      .call({ type: 'init' })
      .then(() => import('@anonimizator/formats/redact'))
      .then(() => (status = 'ready'))
      .catch(() => (status = 'failed'));
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  });

  function readSettings() {
    return {
      limits: $state.snapshot(platform.limits),
      acceptChanges,
      removeComments,
      removeImages,
    };
  }

  function options() {
    return {
      mode,
      profile,
      marker,
      replaceCaseNumbers,
      keepYear,
      hideAmounts,
      hideParameters,
      fileName,
      warnConfidential: true,
    };
  }

  async function addFiles(list: FileList | File[]) {
    error = '';
    notice = '';
    const added: InputFile[] = [];
    for (const f of Array.from(list))
      added.push({ id: newId(), name: f.name, size: f.size, bytes: await f.arrayBuffer() });
    // Size check before sending anything to the worker.
    const ok: InputFile[] = [];
    for (const f of added) {
      if (f.size > platform.limits.maxFileBytes) {
        outcomes = [
          ...outcomes,
          {
            id: f.id,
            name: f.name,
            error: { code: 'tooLarge', params: { size: Math.ceil(f.size / 1048576) } },
          },
        ];
      } else ok.push(f);
    }
    if (!ok.length) return;
    files = [...files, ...ok];
    await client.call({
      type: 'add',
      files: ok.map((f) => ({ id: f.id, name: f.name, bytes: f.bytes.slice(0) })),
    });
    result = undefined;
    // Search right away with the current settings, so the download button shows up at once.
    if (status === 'ready') await find(true);
  }

  async function removeFile(id: string) {
    files = files.filter((f) => f.id !== id);
    outcomes = outcomes.filter((o) => o.id !== id);
    await client.call({ type: 'remove', id });
    result = undefined;
    if (files.length && status === 'ready') await find();
  }

  async function find(reveal = false) {
    if (busy) {
      rerun = true;
      return;
    }
    error = '';
    notice = '';
    busy = 'reading';
    try {
      do {
        rerun = false;
        busy = 'reading';
        const r = await client.call({ type: 'read', settings: readSettings() });
        const tooLarge = outcomes.filter((o) => 'error' in o && o.error.code === 'tooLarge');
        outcomes = [...tooLarge, ...r.outcomes];
        busy = 'searching';
        await run();
      } while (rerun);
      if (reveal && result) {
        // On a narrow screen the download button may start below the fold: bring it into view.
        await tick();
        exportHeading?.focus({ preventScroll: true });
        const top = exportHeading?.getBoundingClientRect().top ?? 0;
        if (top > window.innerHeight * 0.6)
          exportHeading?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    } catch (e) {
      error = messageFor(e);
    } finally {
      busy = '';
    }
  }

  /** Applies a changed setting to the result already on screen. */
  function onSettingsChange(e: Event) {
    if (!result || (e.target as Element).closest('.custom-list, .no-rerun')) return;
    void find();
  }

  async function run() {
    if (!outcomes.some((o) => 'model' in o)) {
      result = undefined;
      return;
    }
    downloaded = false;
    const r = await client.call({
      type: 'run',
      options: options(),
      // The custom list comes first, so decisions made in this session win.
      decisions: [
        ...listToDecisions($state.snapshot(list) as CustomList),
        ...($state.snapshot(decisions) as Decision[]),
      ],
    });
    result = r.result;
    ids = r.ids;
    if (docIndex >= r.result.documents.length) docIndex = 0;
    if (r.result.report.totalHits === 0) notice = t('messages.none');
  }

  async function decide(d: Decision) {
    decisions = [
      ...decisions.filter((x) => !(x.kind === 'toggle' && d.kind === 'toggle' && x.key === d.key)),
      d,
    ];
    await run();
  }

  function messageFor(e: unknown): string {
    if (e instanceof WorkerError) {
      const key = `messages.${e.code}`;
      const msg = t(key, e.params);
      return msg === key ? t('messages.workerError') : msg;
    }
    return t('messages.workerError');
  }

  function outcomeMessage(o: ReadOutcome): string {
    if ('error' in o) {
      const key = `messages.${o.error.code}`;
      const msg = t(key, o.error.params);
      return msg === key ? t('messages.broken') : msg;
    }
    return '';
  }

  function warningText(w: Warning): string {
    const n = Number(w.params?.n ?? 0);
    if (w.code === 'images')
      return t('messages.images', { n, images: pluralize('messages.imagesWord', n) });
    if (w.code === 'embedded')
      return t('messages.embedded', { n, objects: pluralize('messages.objectsWord', n) });
    return t(`messages.${w.code}`, w.params ?? {});
  }

  function leakText(l: Leak): string {
    const e = entityMap.get(l.entityKey);
    if (l.paragraph === 0) return t('messages.gateName', { word: l.text, tag: `[${l.tag}]` });
    return t(e?.type === 'PERSON' ? 'messages.gate' : 'messages.gateOther', {
      word: l.text,
      p: l.paragraph,
      tag: `[${l.tag}]`,
    });
  }

  function outputFor(id: string): 'same' | 'txt' | 'docx' {
    const o = outcomes.find((x) => x.id === id);
    if (o && 'format' in o && o.format === 'pdf') return pdfOutput === 'docx' ? 'docx' : 'txt';
    return 'same';
  }

  async function redacted(id: string) {
    const src = await client.call({ type: 'source', id });
    const { redactPdf } = await import('@anonimizator/formats/redact');
    const bytes = await redactPdf(new Uint8Array(src.bytes), src.result, {
      createCanvas: (w, h) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
      },
      encode: (canvas) =>
        new Promise((resolve, reject) =>
          (canvas as HTMLCanvasElement).toBlob(
            (b) =>
              b
                ? b.arrayBuffer().then((a) => resolve({ bytes: new Uint8Array(a), type: 'jpeg' }))
                : reject(new Error('encode')),
            'image/jpeg',
            0.9,
          ),
        ),
    });
    return {
      name: `${src.result.outputName || 'dokument'}.anon.pdf`,
      bytes,
      mime: 'application/pdf',
    };
  }

  async function downloadResult() {
    if (blocked || !result) return;
    error = '';
    try {
      const outputs = [];
      for (const id of ids) {
        const isPdf = outcomes.some((o) => o.id === id && 'format' in o && o.format === 'pdf');
        outputs.push(
          isPdf && pdfOutput === 'pdf'
            ? await redacted(id)
            : await client.call({ type: 'write', id, output: outputFor(id) }),
        );
      }
      downloaded = true;
      if (outputs.length === 1) {
        const where = await platform.save(outputs[0]!);
        if (where) notice = t('step4.saved', { name: where });
      } else {
        const z = await client.call({
          type: 'zip',
          outputs: Object.fromEntries(ids.map((id) => [id, outputFor(id)])),
          password: password || undefined,
        });
        const where = await platform.save(z);
        if (where) notice = t('step4.saved', { name: where });
      }
    } catch (e) {
      console.error(e);
      error = messageFor(e);
    }
  }

  async function downloadMap() {
    if (!result?.map) return;
    const { json } = await client.call({ type: 'map', password: password || undefined });
    // The output name, not the original one: the original may contain the data that was hidden.
    const base = ids.length === 1 ? result.documents[0]!.outputName || 'dokument' : 'anonimizator';
    const where = await platform.save({
      name: `${base}.mapa-pii.json`,
      bytes: new TextEncoder().encode(json),
      mime: 'application/json',
    });
    if (where) notice = t('step4.saved', { name: where });
  }

  async function copyText() {
    if (blocked || !result) return;
    const text = result.documents
      .map((d) => d.segments.map((s) => s.output).join('\n\n'))
      .join('\n\n');
    await navigator.clipboard.writeText(text);
    notice = t('step4.copied', { n: text.length, chars: pluralize('step4.chars', text.length) });
  }

  async function copySelection() {
    error = '';
    notice = '';
    if (blocked || !result) return;
    const text = selectedText;
    if (!text.trim()) {
      notice = t('step4.selectFirst');
      return;
    }
    const { leaks: found } = await client.call({ type: 'check', text });
    if (found.length) {
      const l = found[0]!;
      error = t('step4.fragmentLeak', { word: l.text, tag: `[${l.tag}]` });
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      error = t('step4.copyFailed');
      return;
    }
    notice = t('step4.copied', { n: text.length, chars: pluralize('step4.chars', text.length) });
  }

  function listCounts(l: CustomList) {
    return { h: l.hide.length, i: l.ignore.length };
  }

  async function openList(json: string) {
    error = '';
    notice = '';
    if (isEncryptedList(json) && !listPassword) {
      pendingList = json;
      notice = t('list.passwordNeeded');
      return;
    }
    try {
      list = await readList(json, listPassword || undefined);
      pendingList = '';
      notice = t('list.loaded', listCounts(list));
      if (result) await run();
    } catch (e) {
      if (e instanceof WrongPasswordError) {
        pendingList = json;
        error = t('list.wrongPassword');
      } else if (e instanceof InvalidListError) error = t('list.invalid');
      else error = t('messages.workerError');
    }
  }

  async function saveList() {
    error = '';
    const merged = mergeList(
      $state.snapshot(list) as CustomList,
      $state.snapshot(decisions) as Decision[],
    );
    const json = await serializeList(merged, listPassword || undefined);
    const where = await platform.save({
      name: 'anonimizator.lista.json',
      bytes: new TextEncoder().encode(json),
      mime: 'application/json',
    });
    if (where) {
      list = merged;
      notice = t('step4.saved', { name: where });
    }
  }

  async function clearAll() {
    if (!confirm(t('step4.clearConfirm'))) return;
    status = 'loading';
    files = [];
    outcomes = [];
    result = undefined;
    decisions = [];
    list = emptyList();
    listPassword = '';
    pendingList = '';
    password = '';
    notice = '';
    error = '';
    try {
      await client.reset();
      status = 'ready';
    } catch {
      status = 'failed';
    }
  }

  function onDrop(ev: DragEvent) {
    ev.preventDefault();
    dragOver = false;
    if (ev.dataTransfer?.files.length) void addFiles(ev.dataTransfer.files);
  }

  function pick() {
    fileInput?.click();
  }

  function formatSize(n: number): string {
    return n > 1048576
      ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB`
      : `${Math.max(1, Math.round(n / 1024))} KB`;
  }
</script>

<div class="tool">
  <p class="status {status}" role="status" aria-live="polite">
    <span class="dot" aria-hidden="true"></span>
    {status === 'loading'
      ? t('status.loading')
      : status === 'ready'
        ? t('status.ready')
        : t('status.failed')}
  </p>

  <ol class="steps" aria-label={t('steps.label')}>
    <li class="seiji" class:active={step === 1} aria-current={step === 1 ? 'step' : undefined}>
      <span>1</span>
      {t('steps.upload')}
    </li>
    <li
      class="matsuba"
      class:active={step === 2 && !downloaded}
      aria-current={step === 2 && !downloaded ? 'step' : undefined}
    >
      <span>2</span>
      {t('steps.review')}
    </li>
    <li class="sora" class:active={downloaded} aria-current={downloaded ? 'step' : undefined}>
      <span>3</span>
      {t('steps.download')}
    </li>
  </ol>

  <section class="block" aria-labelledby="h-upload">
    <h2 id="h-upload" class="visually-hidden">{t('steps.upload')}</h2>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="dropzone"
      class:over={dragOver}
      ondragover={(e) => {
        e.preventDefault();
        dragOver = true;
      }}
      ondragleave={() => (dragOver = false)}
      ondrop={onDrop}
    >
      {#if !touch}<p class="drop-title">{t('step1.title')}</p>{/if}
      <p class="drop-actions">
        <button
          type="button"
          class="button"
          class:secondary={!touch}
          onclick={pick}
          disabled={status !== 'ready'}
        >
          {touch ? t('step1.pick') : t('step1.or')}
        </button>
      </p>
      <p class="small muted">{t('step1.hint')}</p>
      <input
        bind:this={fileInput}
        class="visually-hidden"
        type="file"
        multiple
        accept=".docx,.odt,.pdf,.txt,.md,.doc,text/plain"
        tabindex="-1"
        aria-hidden="true"
        data-testid="file-input"
        onchange={(e) => {
          const el = e.currentTarget as HTMLInputElement;
          if (el.files) void addFiles(el.files);
          el.value = '';
        }}
      />
    </div>

    {#if files.length || outcomes.length}
      <h3 class="small-heading">{t('step1.files')}</h3>
      <ul class="files">
        {#each [...files.map((f) => f.id), ...outcomes
            .filter((o) => !files.some((f) => f.id === o.id))
            .map((o) => o.id)] as id (id)}
          {@const f = files.find((x) => x.id === id)}
          {@const o = outcomes.find((x) => x.id === id)}
          <li>
            <span class="fname">{f?.name ?? o?.name}</span>
            {#if f}<span class="small muted">{formatSize(f.size)}</span>{/if}
            {#if f}<button
                type="button"
                class="link small"
                aria-label={t('step1.remove', { name: f.name })}
                onclick={() => removeFile(id)}
              >
                ×
              </button>{/if}
            {#if o && 'error' in o}<p class="msg error" role="alert">{outcomeMessage(o)}</p>{/if}
            {#if o && 'model' in o}
              {#each o.model.warnings as w, wi (wi)}
                <p class="msg warn">
                  {warningText(w)}
                  {#if w.code === 'images' && !removeImages}
                    <button
                      type="button"
                      class="link"
                      onclick={() => {
                        removeImages = true;
                        void find();
                      }}
                    >
                      {t('messages.imagesAction')}
                    </button>
                  {/if}
                </p>
              {/each}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  {#if notice}<p class="msg info" role="status">{notice}</p>{/if}
  {#if error}<p class="msg error" role="alert">{error}</p>{/if}

  {#if result}
    <div class="results">
      <section class="block export" class:blocked aria-labelledby="h-export">
        <h2 id="h-export" tabindex="-1" bind:this={exportHeading}>{t('step4.title')}</h2>
        {#if blocked}
          <ul class="gate" role="alert">
            {#each leaks.slice(0, 5) as l, i (i)}<li>{leakText(l)}</li>{/each}
          </ul>
        {:else}
          <p class="ok">{t('step4.gateOk')}</p>
        {/if}
        {#if confidential.length}<p class="msg warn">{t('confidential.reminder')}</p>{/if}
        <p class="small muted" data-testid="output-name">
          {t('step4.fileName', { name: result.documents[docIndex]!.outputName })}
        </p>
      </section>
      <div class="export-row" role="group" aria-labelledby="h-export">
        <button
          type="button"
          class="button"
          onclick={downloadResult}
          disabled={blocked || !!busy}
          aria-disabled={blocked || !!busy}
        >
          {t('step4.download')}
        </button>
        <button
          type="button"
          class="button secondary"
          onclick={copyText}
          disabled={blocked || !!busy}
          aria-disabled={blocked || !!busy}
        >
          {t('step4.copy')}
        </button>
      </div>
      {#if mode === 'pseudonymize' && result.map}
        <div class="map">
          <label>
            <span>{t('step4.password')}</span>
            <input type="password" autocomplete="new-password" bind:value={password} />
          </label>
          <button type="button" class="button secondary" onclick={downloadMap}>
            {t('step4.downloadMap')}
          </button>
          <p class="small muted">{t('step4.mapWarning')}</p>
        </div>
      {/if}
      <section class="block" aria-labelledby="h-review">
        <h2 id="h-review">{t('step3.title')}</h2>
        <p class="muted">{t('step3.help')}</p>
        {#if confidential.length}
          <div class="msg warn confidential" role="status" data-testid="confidential">
            <p>{t('confidential.text')}</p>
            <p>
              {t('confidential.count', {
                n: confidential.length,
                marks: pluralize('confidential.marks', confidential.length),
              })}
            </p>
            <ul>
              {#each confidential.slice(0, 5) as m, i (i)}
                <li>
                  {m.paragraph === 0
                    ? t('confidential.placeName', { doc: m.doc, text: m.text })
                    : t('confidential.place', { doc: m.doc, p: m.paragraph, text: m.text })}
                </li>
              {/each}
              {#if confidential.length > 5}<li>
                  {t('confidential.more', { n: confidential.length - 5 })}
                </li>{/if}
            </ul>
          </div>
        {/if}
        {#if result.documents.length > 1}
          <div class="tabs" role="tablist">
            {#each result.documents as d, i (i)}
              <button
                type="button"
                role="tab"
                aria-selected={i === docIndex}
                class:active={i === docIndex}
                onclick={() => (docIndex = i)}
              >
                {d.name}
              </button>
            {/each}
          </div>
        {/if}
        <div class="review">
          <div class="doc" aria-label={t('step3.document')}>
            <Preview
              doc={result.documents[docIndex]!}
              entities={entityMap}
              onToggle={(key, enabled) => decide({ kind: 'toggle', key, enabled })}
              onIgnore={(text) => decide({ kind: 'ignore', text })}
              onHide={(text, type: EntityType) => decide({ kind: 'hide', text, type })}
              onRetype={(key, type) => decide({ kind: 'retype', key, type })}
            />
          </div>
          <aside class="side" class:open={showPanel} aria-label={t('step3.entities')}>
            <button
              type="button"
              class="button small secondary panel-toggle"
              onclick={() => (showPanel = !showPanel)}
            >
              {showPanel ? t('step3.hideEntities') : t('step3.showEntities')}
            </button>
            <div class="side-body">
              <EntityPanel
                entities={result.entities}
                onToggle={(key, enabled) => decide({ kind: 'toggle', key, enabled })}
              />
            </div>
          </aside>
        </div>
      </section>

      <section class="block" aria-labelledby="h-preview">
        <h2 id="h-preview">{t('step4.preview')}</h2>
        <p class="small muted">{t('step4.previewHelp')}</p>
        <!-- A scrollable region must be focusable, so keyboard users can scroll and select text. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          class="output"
          bind:this={outputEl}
          tabindex="0"
          role="region"
          aria-label={t('step4.preview')}
          data-testid="output"
        >
          {#each result.documents[docIndex]!.segments as seg (seg.id)}
            {#if seg.output.trim()}<p>{seg.output}</p>{/if}
          {/each}
        </div>
        <p>
          <button
            type="button"
            class="button secondary small"
            onclick={copySelection}
            disabled={blocked}
            aria-disabled={blocked}
          >
            {t('step4.copySelection')}
          </button>
        </p>
      </section>
    </div>
  {/if}

  {#if files.length}
    <section class="block settings" aria-labelledby="h-settings">
      <h2 id="h-settings">{t('step2.title')}</h2>
      <div class="grid" onchange={onSettingsChange}>
        <fieldset>
          <legend>{t('step2.mode')}</legend>
          <label>
            <input type="radio" bind:group={mode} value="anonymize" />
            {t('step2.modeAnonymize')}
            <span class="small muted">({t('step2.modeAnonymizeHelp')})</span>
          </label>
          <label>
            <input type="radio" bind:group={mode} value="pseudonymize" />
            {t('step2.modePseudonymize')}
            <span class="small muted">({t('step2.modePseudonymizeHelp')})</span>
          </label>
        </fieldset>
        <fieldset>
          <legend>{t('step2.profile')}</legend>
          <label>
            <input
              type="radio"
              name="preset"
              value="standard"
              checked={preset === 'standard'}
              onchange={() => choosePreset('standard')}
            />
            {t('step2.profileStandard')}
          </label>
          <label>
            <input
              type="radio"
              name="preset"
              value="strict"
              checked={preset === 'strict'}
              onchange={() => choosePreset('strict')}
            />
            {t('step2.profileStrict')}
            <span class="small muted">({t('step2.profileStrictHelp')})</span>
          </label>
          <label>
            <input
              type="radio"
              name="preset"
              value="ai"
              checked={preset === 'ai'}
              onchange={() => choosePreset('ai')}
            />
            {t('step2.profileAi')}
            <span class="small muted">({t('step2.profileAiHelp')})</span>
          </label>
        </fieldset>
        <fieldset>
          <legend>{t('step2.marker')}</legend>
          <label>
            <input type="radio" bind:group={marker} value="tag" />
            {t('step2.markerTag')}
          </label>
          <label>
            <input type="radio" bind:group={marker} value="initials" />
            {t('step2.markerInitials')}
          </label>
          <label>
            <input type="radio" bind:group={marker} value="bar" />
            {t('step2.markerBar')}
          </label>
        </fieldset>
        <fieldset>
          <legend>{t('step2.options')}</legend>
          <label>
            <input type="checkbox" bind:checked={replaceCaseNumbers} />
            {t('step2.caseNumbers')}
          </label>
          {#if profile === 'strict'}<label>
              <input type="checkbox" bind:checked={keepYear} />
              {t('step2.keepYear')}
            </label>{/if}
          <label>
            <input type="checkbox" bind:checked={hideAmounts} />
            {t('step2.hideAmounts')}
          </label>
          <label>
            <input type="checkbox" bind:checked={hideParameters} />
            {t('step2.hideParameters')}
          </label>
          <label>
            <input type="checkbox" bind:checked={removeImages} />
            {t('step2.removeImages')}
          </label>
          {#if hasOffice || !result}
            <label>
              <input type="checkbox" bind:checked={acceptChanges} />
              {t('step2.acceptChanges')}
            </label>
            <label>
              <input type="checkbox" bind:checked={removeComments} />
              {t('step2.removeComments')}
            </label>
          {/if}
        </fieldset>
        <fieldset>
          <legend>{t('step2.fileName')}</legend>
          <label>
            <input type="radio" bind:group={fileName} value="replace" />
            {t('step2.fileNameReplace')}
          </label>
          <label>
            <input type="radio" bind:group={fileName} value="neutral" />
            {t('step2.fileNameNeutral')}
          </label>
        </fieldset>
        <fieldset class="custom-list">
          <legend>{t('list.title')}</legend>
          <p class="small muted">{t('list.help')}</p>
          <p class="small" data-testid="list-count">{t('list.count', listCounts(list))}</p>
          <label class="stack">
            <span>{t('list.password')}</span>
            <input type="password" autocomplete="off" bind:value={listPassword} />
          </label>
          <p class="list-actions">
            <button type="button" class="button small secondary" onclick={() => listInput?.click()}>
              {t('list.load')}
            </button>
            {#if pendingList}
              <button type="button" class="button small" onclick={() => openList(pendingList)}>
                {t('list.open')}
              </button>
            {/if}
            <button type="button" class="button small secondary" onclick={saveList}>
              {t('list.save')}
            </button>
          </p>
          <p class="small muted">{t('list.saveHelp')}</p>
          <input
            bind:this={listInput}
            class="visually-hidden"
            type="file"
            accept=".json,application/json"
            tabindex="-1"
            aria-hidden="true"
            data-testid="list-input"
            onchange={async (e) => {
              const el = e.currentTarget as HTMLInputElement;
              const f = el.files?.[0];
              el.value = '';
              if (f) await openList(await f.text());
            }}
          />
        </fieldset>
        {#if hasPdf}
          <fieldset class="no-rerun">
            <legend>{t('step2.pdfOutput')}</legend>
            <label>
              <input type="radio" bind:group={pdfOutput} value="txt" />
              {t('step2.pdfTxt')}
            </label>
            <label>
              <input type="radio" bind:group={pdfOutput} value="docx" />
              {t('step2.pdfDocx')}
            </label>
            <label>
              <input type="radio" bind:group={pdfOutput} value="pdf" />
              {t('step2.pdfRedacted')}
            </label>
          </fieldset>
        {/if}
      </div>
      <p class="actions">
        <button
          type="button"
          class="button"
          onclick={() => find()}
          disabled={status !== 'ready' || !!busy}
        >
          {t('step2.find')}
        </button>
        <span class="progress" role="status" aria-live="polite">
          {#if busy === 'reading'}{t('step2.reading')}{:else if busy === 'searching'}{t(
              'step2.searching',
            )}{:else if result}{t('step2.done', {
              n: result.report.totalHits,
              hits: pluralize('step2.hits', result.report.totalHits),
              g: result.report.groups,
              groups: pluralize('step2.groups', result.report.groups),
            })}{/if}
        </span>
      </p>
    </section>
  {/if}

  {#if files.length || result}
    <p>
      <button type="button" class="button danger small" onclick={clearAll}>
        {t('step4.clear')}
      </button>
    </p>
  {/if}
</div>

<style>
  .tool {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space) * 3);
  }
  .status {
    display: flex;
    align-items: center;
    gap: var(--space);
    margin: 0;
    max-width: none;
    padding: var(--space) 0;
    border-bottom: 1px solid var(--line);
    color: var(--text-muted);
  }
  .status.ready {
    color: var(--success);
  }
  .status.failed {
    color: var(--error);
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--line);
    flex: none;
  }
  .status.ready .dot {
    background: var(--seiji-500);
  }
  .status.failed .dot {
    background: var(--error);
  }
  .steps {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    list-style: none;
    padding: 0;
    margin: 0;
    max-width: none;
  }
  .steps li {
    padding: 12px 16px;
    border: 2px solid var(--matsuba-700);
    font-weight: 600;
    color: var(--text);
  }
  .steps li + li {
    border-left-width: 0;
  }
  .steps li.seiji {
    border-color: var(--seiji-500);
  }
  .steps li.sora {
    border-color: var(--sora-500);
  }
  .steps li.seiji.active {
    background: var(--seiji-500);
    color: var(--ink);
  }
  .steps li.matsuba.active {
    background: var(--matsuba-700);
    color: #fff;
  }
  .steps li.sora.active {
    background: var(--sora-500);
    color: var(--ink-strong);
  }
  .steps span {
    font-family: var(--font-mono);
    margin-right: 6px;
  }
  .steps li {
    white-space: nowrap;
  }
  .dropzone {
    border: 2px dashed var(--matsuba-700);
    border-radius: var(--radius);
    padding: calc(var(--space) * 4);
    text-align: center;
    transition: background-color var(--motion);
  }
  .dropzone.over {
    background: var(--matsuba-100);
  }
  .dropzone p {
    max-width: none;
  }
  .drop-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: calc(var(--space) * 2);
  }
  #h-export {
    scroll-margin-top: calc(var(--space) * 2);
  }
  #h-export:focus {
    outline: none;
  }
  .results {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space) * 2);
  }
  .results > .block + .block {
    margin-top: var(--space);
  }
  .drop-title {
    font-family: var(--font-serif);
    font-size: var(--h3-size);
    font-weight: 600;
    color: var(--heading);
  }
  .small-heading {
    font-family: var(--font-sans);
    font-size: var(--text-size);
    margin-top: calc(var(--space) * 2);
  }
  .files {
    list-style: none;
    padding: 0;
    max-width: none;
  }
  .files li {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space);
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    padding: var(--space) 0;
  }
  .fname {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .msg {
    flex-basis: 100%;
    margin: 4px 0 0;
    max-width: none;
  }
  .msg.error {
    color: var(--error);
  }
  .msg.info {
    color: var(--success);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: calc(var(--space) * 2);
  }
  fieldset {
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: calc(var(--space) * 1.5) calc(var(--space) * 2);
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  legend {
    font-weight: 600;
    padding: 0 4px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: calc(var(--space) * 2);
    margin-top: calc(var(--space) * 2);
    max-width: none;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: var(--space);
  }
  .tabs button {
    font: inherit;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: transparent;
    color: var(--text);
    min-height: 36px;
    padding: 4px 12px;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  .tabs button:hover {
    border-color: var(--text-primary);
  }
  .tabs button.active {
    border-color: var(--text);
    font-weight: 600;
  }
  .review {
    display: grid;
    grid-template-columns: 2fr 1fr;
    gap: var(--gutter);
    align-items: start;
  }
  .panel-toggle {
    display: none;
  }
  .side-body {
    max-height: 70vh;
    overflow: auto;
  }
  .export {
    border-top: 2px solid var(--matsuba-700);
    padding-top: calc(var(--space) * 2);
  }
  .export.blocked {
    border-top-color: var(--error);
  }
  .output {
    max-height: 20rem;
    overflow: auto;
    padding: var(--space);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface);
    white-space: pre-wrap;
    user-select: text;
  }
  .output p {
    margin: 0 0 0.75em;
  }
  .confidential {
    padding: var(--space) calc(var(--space) * 1.5);
    border-left: 4px solid var(--status-warning);
    background: var(--surface);
  }
  .confidential p {
    margin: 0 0 0.5em;
  }
  .confidential ul {
    margin: 0.25em 0 0;
    padding-left: 1.25em;
  }
  .custom-list .stack {
    display: flex;
    flex-direction: column;
    gap: 0.25em;
  }
  .list-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
  }
  /* The download buttons stay in view while the reader scrolls through the review. */
  .export-row {
    display: flex;
    gap: calc(var(--space) * 2);
    flex-wrap: wrap;
    position: sticky;
    top: 0;
    z-index: 7;
    padding: var(--space) 0;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
  }
  .gate {
    color: var(--error);
    padding-left: 20px;
  }
  .ok {
    color: var(--success);
  }
  .map {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space) calc(var(--space) * 2);
    align-items: end;
  }
  .map label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .map input {
    font: inherit;
    padding: 8px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
  }
  .map p {
    flex-basis: 100%;
    margin: 0;
  }
  .link {
    background: none;
    border: none;
    color: var(--link);
    text-decoration: underline;
    cursor: pointer;
    font: inherit;
    padding: 0 4px;
  }
  fieldset label {
    padding: 2px 0;
  }
  fieldset input {
    accent-color: var(--primary-bg);
  }
  @media (max-width: 600px) {
    .steps li {
      padding: 10px 10px;
      font-size: 16px;
    }
    .steps span {
      margin-right: 4px;
    }
    .dropzone {
      padding: calc(var(--space) * 3) calc(var(--space) * 2);
    }
    .drop-actions .button {
      width: 100%;
      justify-content: center;
    }
    /* Bigger touch targets for the settings. */
    fieldset label {
      padding: 6px 0;
    }
    fieldset input {
      width: 20px;
      height: 20px;
      margin: 0 6px 0 0;
      vertical-align: -4px;
    }
    .export-row .button {
      flex: 1 1 auto;
      justify-content: center;
    }
  }
  @media (max-width: 860px) {
    .review {
      grid-template-columns: 1fr;
    }
    .side {
      position: sticky;
      bottom: 0;
      background: var(--bg);
      border-top: 1px solid var(--line);
      padding-top: var(--space);
      z-index: 6;
    }
    .panel-toggle {
      display: inline-flex;
    }
    .side:not(.open) .side-body {
      display: none;
    }
    .side-body {
      max-height: 50vh;
    }
  }
</style>
