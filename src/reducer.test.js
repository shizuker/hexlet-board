import { describe, expect, it } from 'vitest';
import { applyChange, history, initialData, initialState, reducer, updateBoard } from './reducer';

const card = { id: 'a', title: 'Проверить', tags: ['дома'] };
const other = { id: 'b', title: 'Записать', tags: [] };
const change = (data, ...actions) => actions.reduce(updateBoard, data);

describe('Изменения доски', () => {
  it('создаёт, переименовывает и удаляет доску вместе с содержимым', () => {
    const data = change(initialData,
      { type: 'addBoard', id: 'new', title: 'Проект' },
      { type: 'renameBoard', boardId: 'new', title: 'План' },
      { type: 'addColumn', boardId: 'new', id: 'next', title: 'Планы' },
      { type: 'addCards', columnId: 'next', cards: [card] },
    );
    expect(data.boardIds).toEqual(['demo', 'new']);
    expect(data.boards.new.title).toBe('План');
    expect(data.cards.a.columnId).toBe('next');
    expect(updateBoard(data, { type: 'deleteBoard', boardId: 'new' })).toEqual(initialData);
  });

  it('переименовывает и удаляет колонку, чистит её карточки', () => {
    const data = change(initialData,
      { type: 'renameColumn', columnId: 'todo', title: 'Сделать' },
      { type: 'addCards', columnId: 'todo', cards: [card] },
    );
    expect(data.columns.todo.title).toBe('Сделать');
    const result = updateBoard(data, { type: 'deleteColumn', columnId: 'todo' });
    expect(result.boards.demo.columnIds).toEqual([]);
    expect(result.columns).toEqual({});
    expect(result.cards).toEqual({});
  });

  it('редактирует, перемещает и удаляет карточку', () => {
    const data = change(initialData,
      { type: 'addColumn', boardId: 'demo', id: 'done', title: 'Готово' },
      { type: 'addCards', columnId: 'todo', cards: [card, other] },
      { type: 'editCard', cardId: 'a', title: 'Готово', tags: ['важно'] },
      { type: 'moveCard', cardId: 'b', columnId: 'todo', beforeId: 'a' },
    );
    expect(data.columns.todo.cardIds).toEqual(['b', 'a']);
    expect(data.cards.a).toMatchObject({ title: 'Готово', tags: ['важно'] });
    const moved = updateBoard(data, { type: 'moveCard', cardId: 'a', columnId: 'done' });
    expect(moved.cards.a.columnId).toBe('done');
    expect(moved.columns.todo.cardIds).toEqual(['b']);
    expect(moved.columns.done.cardIds).toEqual(['a']);
    const removed = updateBoard(moved, { type: 'deleteCard', cardId: 'a' });
    expect(removed.cards.a).toBeUndefined();
    expect(removed.columns.done.cardIds).toEqual([]);
    expect(initialData.columns.todo.cardIds).toEqual([]);
  });

  it('сохраняет порядок при переносе перед карточкой в другой колонке', () => {
    const data = change(initialData,
      { type: 'addColumn', boardId: 'demo', id: 'done', title: 'Готово' },
      { type: 'addCards', columnId: 'todo', cards: [card] },
      { type: 'addCards', columnId: 'done', cards: [other] },
      { type: 'moveCard', cardId: 'a', columnId: 'done', beforeId: 'b' },
    );
    expect(data.columns.done.cardIds).toEqual(['a', 'b']);
  });

  it('пропускает запросы к удалённым объектам и перенос на себя', () => {
    for (const type of ['renameBoard', 'deleteBoard', 'addColumn', 'renameColumn', 'deleteColumn', 'addCards', 'editCard', 'deleteCard', 'moveCard', 'unknown']) {
      expect(updateBoard(initialData, { type })).toBe(initialData);
    }
    expect(updateBoard(initialData, { type: 'addCards', columnId: 'todo', cards: [] })).toBe(initialData);
    const data = updateBoard(initialData, { type: 'addCards', columnId: 'todo', cards: [card] });
    expect(updateBoard(data, { type: 'moveCard', cardId: 'a', columnId: 'todo', beforeId: 'a' })).toBe(data);
    expect(updateBoard(data, { type: 'moveCard', cardId: 'a', columnId: 'todo' })).toBe(data);
    const twoBoards = change(data, { type: 'addBoard', id: 'x', title: 'X' }, { type: 'addColumn', boardId: 'x', id: 'x1', title: 'X' });
    expect(updateBoard(twoBoards, { type: 'moveCard', cardId: 'a', columnId: 'x1' })).toBe(twoBoards);
  });
});

it('помнит 50 изменений, отменяет и повторяет, сбрасывает повтор после новой правки', () => {
  let state = history(initialData);
  expect(applyChange(state, { type: 'undo' })).toBe(state);
  expect(applyChange(state, { type: 'redo' })).toBe(state);
  for (let i = 0; i < 55; i++) {
    state = applyChange(state, { type: 'renameBoard', boardId: 'demo', title: String(i) });
  }
  expect(state.past).toHaveLength(50);
  const undone = applyChange(state, { type: 'undo' });
  expect(undone.present.boards.demo.title).toBe('53');
  expect(applyChange(undone, { type: 'redo' })).toEqual(state);
  expect(applyChange(undone, { type: 'renameBoard', boardId: 'demo', title: 'Новый' }).future).toEqual([]);
});

it('подтверждает или откатывает очередь и принимает свежие данные другой вкладки', () => {
  const start = initialState({ data: initialData, version: '' });
  const queued = reducer(start, { type: 'queue', change: { id: '1', action: { type: 'addBoard', id: 'new', title: 'Новая' } } });
  expect(queued.pending).toHaveLength(1);
  expect(reducer(queued, { type: 'saved', id: 'лишний' })).toBe(queued);
  const saved = reducer(queued, { type: 'saved', id: '1', version: '2' });
  expect(saved.pending).toHaveLength(0);
  expect(saved.committed.present.boardIds).toContain('new');
  const failed = reducer(queued, { type: 'failed', id: '1' });
  expect(failed.pending).toHaveLength(0);
  expect(failed.committed).toBe(start.committed);
  expect(failed.error).toMatch(/не сохранено/);
  expect(reducer(failed, { type: 'clearError' }).error).toBeNull();
  const old = { type: 'received', snapshot: { version: '1', data: initialData } };
  expect(reducer(saved, old)).toBe(saved);
  const synced = reducer(saved, { type: 'received', snapshot: { version: '3', data: initialData } });
  expect(synced.committed.present).toBe(initialData);
  expect(reducer(synced, { type: 'unknown' })).toBe(synced);
});
