import React from 'react';
import { Link } from 'react-router-dom';
import { newId, useBoard } from './store';

export default function Boards() {
  const { present, change } = useBoard();

  function add(event) {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get('title').trim();
    if (!title) return;
    change({ type: 'addBoard', id: newId(), title });
    event.currentTarget.reset();
  }

  return (
    <main>
      <h1>Доски</h1>
      <form className="row" onSubmit={add}>
        <input aria-label="Название доски" name="title" placeholder="Название доски" required />
        <button>Создать доску</button>
      </form>
      <ul className="board-list">
        {present.boardIds.map(id => (
          <li key={id}>
            <Link to={'/boards/' + id}>{present.boards[id].title}</Link>
            <button onClick={() => {
              const title = window.prompt('Название доски', present.boards[id].title)?.trim();
              if (title) change({ type: 'renameBoard', boardId: id, title });
            }}>Переименовать</button>
            <button onClick={() => change({ type: 'deleteBoard', boardId: id })}>Удалить</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
