export const initialData = {
  boardIds: ['demo'],
  boards: { demo: { id: 'demo', title: 'Учебная доска', columnIds: ['todo'] } },
  columns: { todo: { id: 'todo', title: 'К выполнению', boardId: 'demo', cardIds: [] } },
  cards: {},
};

function without(items, ids) {
  const remaining = { ...items };
  for (const id of ids) delete remaining[id];
  return remaining;
}

function update(data, table, item) {
  return { ...data, [table]: { ...data[table], [item.id]: item } };
}

export function updateBoard(data, action) {
  const board = data.boards[action.boardId];
  const column = data.columns[action.columnId];
  const card = data.cards[action.cardId];

  switch (action.type) {
    case 'addBoard': {
      const newBoard = { id: action.id, title: action.title, columnIds: [] };
      return update({ ...data, boardIds: [...data.boardIds, action.id] }, 'boards', newBoard);
    }
    case 'renameBoard':
      return board ? update(data, 'boards', { ...board, title: action.title }) : data;
    case 'deleteBoard': {
      if (!board) return data;
      const cardIds = board.columnIds.flatMap(id => data.columns[id].cardIds);
      return {
        boardIds: data.boardIds.filter(id => id !== board.id),
        boards: without(data.boards, [board.id]),
        columns: without(data.columns, board.columnIds),
        cards: without(data.cards, cardIds),
      };
    }
    case 'addColumn': {
      if (!board) return data;
      const newColumn = { id: action.id, title: action.title, boardId: board.id, cardIds: [] };
      return update(update(data, 'columns', newColumn), 'boards', {
        ...board, columnIds: [...board.columnIds, action.id],
      });
    }
    case 'renameColumn':
      return column ? update(data, 'columns', { ...column, title: action.title }) : data;
    case 'deleteColumn': {
      if (!column) return data;
      const owner = data.boards[column.boardId];
      return update({
        ...data,
        columns: without(data.columns, [column.id]),
        cards: without(data.cards, column.cardIds),
      }, 'boards', { ...owner, columnIds: owner.columnIds.filter(id => id !== column.id) });
    }
    case 'addCards': {
      if (!column || !action.cards.length) return data;
      const cards = { ...data.cards };
      for (const item of action.cards) cards[item.id] = { ...item, columnId: column.id };
      return update({ ...data, cards }, 'columns', {
        ...column, cardIds: [...column.cardIds, ...action.cards.map(item => item.id)],
      });
    }
    case 'editCard':
      return card ? update(data, 'cards', { ...card, title: action.title, tags: action.tags }) : data;
    case 'deleteCard': {
      if (!card) return data;
      const owner = data.columns[card.columnId];
      return update({ ...data, cards: without(data.cards, [card.id]) }, 'columns', {
        ...owner, cardIds: owner.cardIds.filter(id => id !== card.id),
      });
    }
    case 'moveCard': {
      if (!card || !column || action.beforeId === card.id) return data;
      const source = data.columns[card.columnId];
      if (source.boardId !== column.boardId) return data;
      const sourceIds = source.cardIds.filter(id => id !== card.id);
      const targetIds = source.id === column.id ? sourceIds : [...column.cardIds];
      const index = targetIds.indexOf(action.beforeId);
      targetIds.splice(index < 0 ? targetIds.length : index, 0, card.id);
      if (source.id === column.id) {
        if (targetIds.every((id, i) => id === column.cardIds[i])) return data;
        return update(data, 'columns', { ...column, cardIds: targetIds });
      }
      return {
        ...data,
        cards: { ...data.cards, [card.id]: { ...card, columnId: column.id } },
        columns: {
          ...data.columns,
          [source.id]: { ...source, cardIds: sourceIds },
          [column.id]: { ...column, cardIds: targetIds },
        },
      };
    }
    default:
      return data;
  }
}

export function history(present) {
  return { present, past: [], future: [] };
}

export function applyChange(state, action) {
  const { present, past, future } = state;
  if (action.type === 'undo') {
    return past.length
      ? { present: past.at(-1), past: past.slice(0, -1), future: [present, ...future] }
      : state;
  }
  if (action.type === 'redo') {
    return future.length
      ? { present: future[0], past: [...past, present], future: future.slice(1) }
      : state;
  }
  const next = action.type === 'sync' ? action.data : updateBoard(present, action);
  if (next === present) return state;
  return { present: next, past: [...past.slice(-49), present], future: [] };
}

export function initialState(snapshot) {
  return { committed: history(snapshot.data), version: snapshot.version, pending: [], error: null };
}

export function reducer(state, action) {
  switch (action.type) {
    case 'queue':
      return { ...state, pending: [...state.pending, action.change] };
    case 'saved':
    case 'failed': {
      const [change, ...pending] = state.pending;
      if (change?.id !== action.id) return state;
      if (action.type === 'saved') {
        return {
          ...state, pending,
          committed: applyChange(state.committed, change.action),
          version: action.version,
        };
      }
      return { ...state, pending, error: 'Изменение не сохранено. Попробуйте ещё раз.' };
    }
    case 'received': {
      const { version, data } = action.snapshot;
      if (version <= state.version) return state;
      return { ...state, version, committed: applyChange(state.committed, { type: 'sync', data }) };
    }
    case 'clearError':
      return { ...state, error: null };
    default:
      return state;
  }
}
