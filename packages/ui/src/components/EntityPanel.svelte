<script lang="ts">
  import { CATEGORY_OF, type Category, type Entity } from '@anonimizator/core';
  import { pluralize, t } from '../i18n';

  interface Props {
    entities: Entity[];
    onToggle: (key: string, enabled: boolean) => void;
  }
  let { entities, onToggle }: Props = $props();

  const ORDER: Category[] = [
    'persons',
    'identifiers',
    'addresses',
    'companies',
    'contact',
    'other',
  ];
  let query = $state('');

  const groups = $derived(
    ORDER.map((c) => ({
      category: c,
      items: entities
        .filter((e) => CATEGORY_OF[e.type] === c)
        .filter(
          (e) =>
            !query.trim() ||
            e.forms.some((f) =>
              f.toLocaleLowerCase('pl').includes(query.trim().toLocaleLowerCase('pl')),
            ),
        ),
    })).filter((g) => g.items.length),
  );
</script>

<div class="panel">
  <label class="search">
    <span class="small">{t('step3.search')}</span>
    <input type="search" bind:value={query} />
  </label>
  {#each groups as g (g.category)}
    <section aria-labelledby="group-{g.category}">
      <h3 id="group-{g.category}" class="group {g.category}">
        {t('step3.groups.' + g.category)} <span class="muted">({g.items.length})</span>
      </h3>
      <ul>
        {#each g.items as e (e.key)}
          <li>
            <label class:off={!e.enabled}>
              <input
                type="checkbox"
                checked={e.enabled}
                onchange={(ev) => onToggle(e.key, (ev.currentTarget as HTMLInputElement).checked)}
              />
              <span class="name">
                {t('step3.row', {
                  name: e.label,
                  n: e.occurrences,
                  occurrences: pluralize('step3.occurrences', e.occurrences),
                })}
              </span>
              {#if e.enabled && e.tag}<code class="tag">[{e.tag}]</code>{/if}
              <span class="type small muted">{t('types.' + e.type)}</span>
            </label>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space) * 2);
  }
  .search {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  input[type='search'] {
    font: inherit;
    width: 100%;
    min-height: 40px;
    padding: 6px 8px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    border-radius: var(--radius);
  }
  h3.group {
    font-family: var(--font-sans);
    font-size: var(--text-size);
    color: var(--text);
    margin: 0 0 var(--space);
    padding-left: 10px;
    border-left: 4px solid var(--hit-address-line);
  }
  h3.persons,
  h3.companies {
    border-left-color: var(--hit-person-line);
  }
  h3.identifiers,
  h3.contact {
    border-left-color: var(--hit-id-line);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  li {
    border-bottom: 1px solid var(--line);
    padding: 6px 0;
  }
  label {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 2px 8px;
    align-items: baseline;
    cursor: pointer;
  }
  label.off .name {
    color: var(--text-muted);
    text-decoration: line-through;
  }
  .name {
    overflow-wrap: anywhere;
  }
  .tag,
  .type {
    grid-column: 2;
  }
  .tag {
    font-size: 14px;
  }
</style>
