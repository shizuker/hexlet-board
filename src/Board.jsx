import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Column, { revealCard } from './Column';
import Editor, { readTags } from './Editor';
import { newId, useBoard } from './store';

export default function Board({ id, notFound }) {
  const { present, past, future, change } = useBoard();
  const board = present.boards[id];
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const tags = params.get('tags') || '';
  const [editor, setEditor] = useState(null);
  const search = useRef(null);
  const viewports = useRef(new Map());

  const visibleCards = useMemo(() => {
    const selectedTags = readTags(tags);
    return (board?.columnIds || []).map(columnId => present.columns[columnId].cardIds.filter(cardId => {
      const card = present.cards[cardId];
      return card.title.toLowerCase().includes(q.trim().toLowerCase())
        && selectedTags.every(tag => card.tags.includes(tag));
    }));
  }, [board, present, q, tags]);

  function setFilter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function openEditor(columnId, card, opener) {
    setEditor({ columnId, card, opener });
  }

  function addColumn(event) {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get('title').trim();
    if (!title) return;
    change({ type: 'addColumn', boardId: id, id: newId(), title });
    event.currentTarget.reset();
  }

  function register(columnId, node) {
    if (node) viewports.current.set(columnId, node);
    else viewports.current.delete(columnId);
  }

  function generate() {
    const columnId = board.columnIds[0];
    const batch = newId();
    const cards = Array.from({ length: 10_000 }, (_, i) => ({
      id: batch + '-' + i, title: 'Карточка ' + (i + 1), tags: [],
    }));
    change({ type: 'addCards', columnId, cards });
  }

  useEffect(() => {
    if (!board || editor) return;
    function onKeyDown(event) {
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault();
        change({ type: event.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (key === '/') {
        event.preventDefault();
        search.current.focus();
      }
      const activeId = event.target.dataset?.cardId;
      const card = present.cards[activeId];
      if (key === 'n' && board.columnIds.length) {
        openEditor(card?.columnId || board.columnIds[0], null, document.activeElement);
      }
      if (!key.startsWith('arrow')) return;
      let columnIndex = card ? board.columnIds.indexOf(card.columnId) : visibleCards.findIndex(ids => ids.length);
      if (columnIndex < 0) return;
      let cardIndex = card ? visibleCards[columnIndex].indexOf(card.id) : 0;
      if (card && key === 'arrowup') cardIndex--;
      if (card && key === 'arrowdown') cardIndex++;
      if (card && key === 'arrowleft') columnIndex--;
      if (card && key === 'arrowright') columnIndex++;
      const ids = visibleCards[columnIndex];
      if ((key === 'arrowleft' || key === 'arrowright') && ids) cardIndex = Math.min(cardIndex, ids.length - 1);
      const targetId = ids?.[cardIndex];
      if (!targetId) return;
      event.preventDefault();
      const viewport = viewports.current.get(board.columnIds[columnIndex]);
      revealCard(viewport, cardIndex);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        viewport.querySelector('[data-card-id="' + targetId + '"]')?.focus();
      }));
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [board, change, editor, present.cards, visibleCards]);

  if (!board) return notFound;
  return (
    <main>
      <h1>{board.title}</h1>
      <div className="row controls">
        <input ref={search} type="search" aria-label="Поиск" placeholder="Поиск" value={q} onChange={event => setFilter('q', event.target.value)} />
        <input aria-label="Фильтр по тегам" placeholder="Теги через запятую" value={tags} onChange={event => setFilter('tags', event.target.value)} />
        <button onClick={() => change({ type: 'undo' })} disabled={!past.length}>Отменить</button>
        <button onClick={() => change({ type: 'redo' })} disabled={!future.length}>Повторить</button>
      </div>
      <form className="row controls" onSubmit={addColumn}>
        <input name="title" aria-label="Название колонки" placeholder="Название колонки" required />
        <button>Создать колонку</button>
        <button type="button" onClick={generate} disabled={!board.columnIds.length}>Сгенерировать 10 000 карточек</button>
      </form>
      <div className="columns">
        {board.columnIds.map((columnId, index) => (
          <Column key={columnId} column={present.columns[columnId]} cardIds={visibleCards[index]} cards={present.cards}
            change={change} openEditor={openEditor} register={register} />
        ))}
      </div>
      {editor && <Editor editor={editor} change={change} fallbackFocus={search} close={() => setEditor(null)} />}
    </main>
  );
}
