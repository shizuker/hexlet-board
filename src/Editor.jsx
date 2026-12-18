import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { newId } from './store';

export function readTags(text) {
  return [...new Set(text.toLowerCase().split(',').map(tag => tag.trim()).filter(Boolean))];
}

export default function Editor({ editor, change, close, fallbackFocus }) {
  const { card, columnId, opener } = editor;
  const titleField = useRef(null);
  const dialog = useRef(null);

  useLayoutEffect(() => {
    titleField.current.focus();
    return () => {
      requestAnimationFrame(() => (opener?.isConnected ? opener : fallbackFocus.current)?.focus());
    };
  }, [opener, fallbackFocus]);

  function onKeyDown(event) {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('input, button')];
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = fields.get('title').trim();
    if (!title) return;
    const tags = readTags(fields.get('tags'));
    if (card) change({ type: 'editCard', cardId: card.id, title, tags });
    else change({ type: 'addCards', columnId, cards: [{ id: newId(), title, tags }] });
    close();
  }

  return createPortal(
    <div className="backdrop" onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="editor-heading" ref={dialog} onKeyDown={onKeyDown} onSubmit={save}>
        <h2 id="editor-heading">{card ? 'Редактировать карточку' : 'Новая карточка'}</h2>
        <label>Название <input name="title" ref={titleField} defaultValue={card?.title} required /></label>
        <label>Теги через запятую <input name="tags" defaultValue={card?.tags.join(', ')} /></label>
        <div className="row">
          <button>Сохранить</button>
          <button type="button" onClick={close}>Отмена</button>
          {card && <button type="button" onClick={() => {
            change({ type: 'deleteCard', cardId: card.id });
            close();
          }}>Удалить карточку</button>}
        </div>
      </form>
    </div>,
    document.body,
  );
}
