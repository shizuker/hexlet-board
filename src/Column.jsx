import React, { useState } from 'react';

const rowHeight = 78;
const viewportHeight = 390;

export function revealCard(viewport, index) {
  const top = index * rowHeight;
  if (top < viewport.scrollTop) viewport.scrollTop = top;
  if (top + rowHeight > viewport.scrollTop + viewportHeight) {
    viewport.scrollTop = top + rowHeight - viewportHeight;
  }
}

export default function Column({ column, cardIds, cards, register, change, openEditor }) {
  const [scrollTop, setScrollTop] = useState(0);
  const visibleTop = Math.min(scrollTop, Math.max(0, cardIds.length * rowHeight - viewportHeight));
  const start = Math.max(0, Math.floor(visibleTop / rowHeight) - 3);
  const end = start + 12;

  function drop(event, beforeId) {
    event.preventDefault();
    event.stopPropagation();
    const cardId = event.dataTransfer.getData('text/plain');
    if (cardId) change({ type: 'moveCard', cardId, columnId: column.id, beforeId });
  }

  function dragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const viewport = event.currentTarget;
    const rect = viewport.getBoundingClientRect();
    if (event.clientY < rect.top + 22) viewport.scrollTop -= 16;
    if (event.clientY > rect.bottom - 22) viewport.scrollTop += 16;
  }

  return (
    <section className="column" aria-label={column.title}>
      <h2>{column.title} <small>{cardIds.length}</small></h2>
      <div className="row">
        <button onClick={event => openEditor(column.id, null, event.currentTarget)}>Новая карточка</button>
        <button onClick={() => {
          const title = window.prompt('Название колонки', column.title)?.trim();
          if (title) change({ type: 'renameColumn', columnId: column.id, title });
        }}>Переименовать</button>
        <button onClick={() => change({ type: 'deleteColumn', columnId: column.id })}>Удалить</button>
      </div>
      <div
        className="viewport"
        ref={node => register(column.id, node)}
        onScroll={event => setScrollTop(event.currentTarget.scrollTop)}
        onDragOver={dragOver}
        onDrop={event => drop(event)}
      >
        {cardIds.length === 0 && <p className="empty">Сюда можно перетащить карточку</p>}
        <div className="track" style={{ height: cardIds.length * rowHeight }}>
          {cardIds.slice(start, end).map((id, offset) => (
            <div className="card-slot" key={id} style={{ top: (start + offset) * rowHeight }} onDrop={event => drop(event, id)}>
              <button
                type="button"
                className="card"
                data-card-id={id}
                draggable
                onDragStart={event => {
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', id);
                }}
                onClick={event => openEditor(column.id, cards[id], event.currentTarget)}
              >
                <strong>{cards[id].title}</strong>
                <span>{cards[id].tags.map(tag => '#' + tag).join(' ')}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
