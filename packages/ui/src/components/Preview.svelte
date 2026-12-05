<script lang="ts">
  import {
    CATEGORY_OF,
    type DocumentResult,
    type Entity,
    type EntityType,
    type SegmentResult,
  } from '@anonimizator/core';
  import { t } from '../i18n';

  interface Props {
    doc: DocumentResult;
    entities: Map<string, Entity>;
    onToggle: (key: string, enabled: boolean) => void;
    onIgnore: (text: string) => void;
    onHide: (text: string, type: EntityType) => void;
    onRetype: (key: string, type: EntityType) => void;
  }
  let { doc, entities, onToggle, onIgnore, onHide, onRetype }: Props = $props();

  const TYPES = Object.keys(CATEGORY_OF) as EntityType[];
  const DASHED = new Set(['companies', 'contact', 'other']);

  interface Piece {
    text: string;
    key?: string;
    type?: EntityType;
    leak?: boolean;
    tag?: string;
    on?: boolean;
  }

  /** Maps an offset in the output back to the original text of a segment. */
  function toOriginal(seg: SegmentResult, pos: number): number {
    let delta = 0;
    for (const r of [...seg.replacements].sort((a, b) => a.start - b.start)) {
      const outStart = r.start + delta;
      if (pos < outStart) break;
      delta += r.text.length - (r.end - r.start);
    }
    return pos - delta;
  }

  function pieces(seg: SegmentResult, index: number): Piece[] {
    const marks: Array<{ start: number; end: number; key?: string; leak?: boolean; tag?: string }> =
      seg.spans.map((s) => ({ start: s.start, end: s.end, key: s.key }));
    for (const l of doc.leaks.filter((l) => l.paragraph === index + 1)) {
      const s = toOriginal(seg, l.start);
      const e = s + (l.end - l.start);
      if (!marks.some((m) => m.start < e && s < m.end))
        marks.push({ start: s, end: e, leak: true, tag: l.tag });
    }
    marks.sort((a, b) => a.start - b.start);
    const out: Piece[] = [];
    let pos = 0;
    for (const m of marks) {
      if (m.start < pos) continue;
      if (m.start > pos) out.push({ text: seg.original.slice(pos, m.start) });
      const e = m.key ? entities.get(m.key) : undefined;
      out.push({
        text: seg.original.slice(m.start, m.end),
        key: m.key,
        type: e?.type,
        leak: m.leak,
        tag: m.leak ? m.tag : e?.tag,
        on: e?.enabled,
      });
      pos = m.end;
    }
    if (pos < seg.original.length) out.push({ text: seg.original.slice(pos) });
    return out;
  }

  let menu: { key: string; text: string; x: number; y: number } | undefined = $state();
  let selection: { text: string; x: number; y: number; type: EntityType } | undefined = $state();
  let root: HTMLElement | undefined = $state();

  function openMenu(ev: Event, p: Piece) {
    if (!p.key) return;
    const el = ev.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const base = root!.getBoundingClientRect();
    selection = undefined;
    menu = { key: p.key, text: p.text, x: r.left - base.left, y: r.bottom - base.top + 4 };
  }

  function onKey(ev: KeyboardEvent, p: Piece) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      openMenu(ev, p);
    }
  }

  function guessType(text: string): EntityType {
    if (/@/.test(text)) return 'EMAIL';
    if (/^\+?[\d\s-]{9,}$/.test(text)) return 'PHONE';
    if (/\d/.test(text) && /^(ul\.|al\.|pl\.|os\.)/i.test(text)) return 'ADDRESS';
    return 'PERSON';
  }

  function onMouseUp() {
    const sel = window.getSelection();
    const text = sel?.toString().replace(/\s+/g, ' ').trim() ?? '';
    if (!sel || !text || text.length > 120 || !root || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;
    const r = range.getBoundingClientRect();
    const base = root.getBoundingClientRect();
    menu = undefined;
    selection = { text, x: r.left - base.left, y: r.bottom - base.top + 4, type: guessType(text) };
  }

  function category(type: EntityType | undefined): string {
    return type ? CATEGORY_OF[type] : 'other';
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="preview" bind:this={root} onmouseup={onMouseUp}>
  {#each doc.segments as seg, i (seg.id)}
    <p class="seg" class:sub={seg.id.includes('@')}>
      {#each pieces(seg, i) as p, j (j)}
        {#if p.key}
          <span
            class="hit {category(p.type)}"
            class:dashed={DASHED.has(category(p.type))}
            class:off={!p.on}
            tabindex="0"
            role="button"
            aria-label="{p.type ? t('types.' + p.type) : ''}{p.on
              ? ` ${p.tag}`
              : ` (${t('step3.unchecked')})`}: {p.text}"
            data-label={p.type ? t('types.' + p.type) : ''}
            onclick={(e) => openMenu(e, p)}
            onkeydown={(e) => onKey(e, p)}
          >
            {p.text}
          </span>
        {:else if p.leak}
          <mark class="hit leak" data-label={t('step3.residual')}>{p.text}</mark>
        {:else}
          {p.text}
        {/if}
      {/each}
    </p>
  {/each}

  {#if menu}
    {@const m = menu}
    {@const e = entities.get(m.key)}
    <div class="popover" role="dialog" aria-label={m.text} style:left="{m.x}px" style:top="{m.y}px">
      {#if e}
        <p class="popover-title">{t('types.' + e.type)}{e.tag ? ` · ${e.tag}` : ''}</p>
        <button
          type="button"
          class="button small secondary"
          onclick={() => {
            onToggle(m.key, !e.enabled);
            menu = undefined;
          }}
        >
          {e.enabled ? t('step3.turnOff') : t('step3.turnOn')}
        </button>
        <button
          type="button"
          class="button small secondary"
          onclick={() => {
            onIgnore(m.text);
            menu = undefined;
          }}
        >
          {t('step3.notPersonal')}
        </button>
        <label class="small">
          {t('step3.changeType')}
          <select
            value={e.type}
            onchange={(ev) => {
              onRetype(m.key, (ev.currentTarget as HTMLSelectElement).value as EntityType);
              menu = undefined;
            }}
          >
            {#each TYPES as ty (ty)}<option value={ty}>{t('types.' + ty)}</option>{/each}
          </select>
        </label>
      {/if}
      <button type="button" class="link" onclick={() => (menu = undefined)}>
        {t('step3.close')}
      </button>
    </div>
  {/if}

  {#if selection}
    {@const s = selection}
    <div class="popover" role="dialog" aria-label={s.text} style:left="{s.x}px" style:top="{s.y}px">
      <label class="small">
        {t('step3.changeType')}
        <select bind:value={s.type}>
          {#each TYPES as ty (ty)}<option value={ty}>{t('types.' + ty)}</option>{/each}
        </select>
      </label>
      <button
        type="button"
        class="button small"
        onclick={() => {
          onHide(s.text, s.type);
          selection = undefined;
          window.getSelection()?.removeAllRanges();
        }}
      >
        {t('step3.hideEverywhere', {
          text: s.text.length > 40 ? s.text.slice(0, 40) + '…' : s.text,
        })}
      </button>
      <button type="button" class="link" onclick={() => (selection = undefined)}>
        {t('step3.close')}
      </button>
    </div>
  {/if}
</div>

<style>
  .preview {
    position: relative;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: calc(var(--space) * 3);
    min-height: 240px;
  }
  .seg {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-width: none;
  }
  .seg.sub {
    color: var(--text-muted);
    font-size: var(--small-size);
  }
  .hit {
    color: var(--hit-text);
    border-radius: 1px;
    padding: 0 1px;
    cursor: pointer;
    text-decoration-line: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 3px;
    text-decoration-style: solid;
  }
  .hit.dashed {
    text-decoration-style: dashed;
  }
  .hit.persons,
  .hit.companies {
    background: var(--hit-person-bg);
    text-decoration-color: var(--hit-person-line);
  }
  .hit.identifiers,
  .hit.contact {
    background: var(--hit-id-bg);
    text-decoration-color: var(--hit-id-line);
  }
  .hit.addresses,
  .hit.other {
    background: var(--hit-address-bg);
    text-decoration-color: var(--hit-address-line);
  }
  .hit.off {
    background: transparent;
    color: var(--text);
    text-decoration-style: dotted;
    text-decoration-color: var(--unchecked-line);
  }
  .hit.leak {
    background: transparent;
    color: var(--text);
    outline: 2px solid var(--error);
    text-decoration: none;
    cursor: default;
  }
  .hit:hover::after,
  .hit:focus-visible::after {
    content: attr(data-label);
    position: absolute;
    transform: translateY(-120%);
    margin-left: -4px;
    background: var(--text);
    color: var(--bg);
    font-size: 13px;
    line-height: 18px;
    padding: 1px 6px;
    border-radius: var(--radius);
    pointer-events: none;
    white-space: nowrap;
  }
  .popover {
    position: absolute;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: var(--space);
    background: var(--surface);
    border: 1px solid var(--text);
    border-radius: var(--radius);
    padding: calc(var(--space) * 1.5);
    min-width: 240px;
    max-width: min(360px, 90vw);
  }
  .popover-title {
    margin: 0;
    font-weight: 600;
  }
  .popover label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  select {
    font: inherit;
    padding: 4px;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border-strong);
  }
  .link {
    background: none;
    border: none;
    color: var(--link);
    text-decoration: underline;
    cursor: pointer;
    font: inherit;
    align-self: flex-start;
    padding: 0;
  }
</style>
