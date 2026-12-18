import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { saveChange } from './api';
import { applyChange, initialData, initialState, reducer } from './reducer';

const storageKey = 'student-board-v1';
const BoardContext = createContext();

function readStorage() {
  try {
    const snapshot = JSON.parse(localStorage.getItem(storageKey));
    if (snapshot?.data?.boardIds && typeof snapshot.version === 'string') return snapshot;
  } catch {
  }
  return { data: initialData, version: '' };
}

function useLocalStorage(data, version) {
  useEffect(() => {
    if (!version) return;
    function save() {
      try {
        if (readStorage().version < version) {
          localStorage.setItem(storageKey, JSON.stringify({ data, version }));
        }
      } catch {
      }
    }
    const timer = setTimeout(save, 250);
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', save);
    };
  }, [data, version]);
}

export function newId() {
  return crypto.randomUUID();
}

export function BoardProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, () => initialState(readStorage()));
  const versionClock = useRef(Number.parseInt(state.version, 10) || 0);
  const origin = useMemo(newId, []);
  const channel = useRef(null);
  const first = state.pending[0];
  const savedData = state.committed.present;
  useLocalStorage(savedData, state.version);

  useEffect(() => {
    const connection = new BroadcastChannel(storageKey);
    channel.current = connection;
    connection.onmessage = ({ data: snapshot }) => {
      versionClock.current = Math.max(versionClock.current, Number.parseInt(snapshot.version, 10));
      dispatch({ type: 'received', snapshot });
    };
    return () => connection.close();
  }, []);

  useEffect(() => {
    if (state.version.endsWith(origin)) {
      channel.current?.postMessage({ data: savedData, version: state.version });
    }
  }, [origin, savedData, state.version]);

  useEffect(() => {
    if (!first) return;
    let active = true;
    saveChange().then(() => {
      if (!active) return;
      versionClock.current = Math.max(Date.now(), versionClock.current + 1);
      const version = versionClock.current + ':' + origin;
      dispatch({ type: 'saved', id: first.id, version });
    }, () => {
      if (active) dispatch({ type: 'failed', id: first.id });
    });
    return () => { active = false; };
  }, [first, origin]);

  useEffect(() => {
    if (!state.error) return;
    const timer = setTimeout(() => dispatch({ type: 'clearError' }), 3800);
    return () => clearTimeout(timer);
  }, [state.error]);

  const current = useMemo(() => state.pending.reduce(
    (result, change) => applyChange(result, change.action), state.committed,
  ), [state.committed, state.pending]);

  function change(action) {
    dispatch({ type: 'queue', change: { id: newId(), action } });
  }

  return (
    <BoardContext.Provider value={{ ...current, change }}>
      {children}
      {state.error && <div className="toast" role="alert">{state.error}</div>}
    </BoardContext.Provider>
  );
}

export function useBoard() {
  return useContext(BoardContext);
}
