import React, { lazy, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { BoardProvider } from './store';
import './style.css';

const Board = lazy(() => import('./Board'));
const Boards = lazy(() => import('./Boards'));

function NotFound() {
  return <main><h1>404 — страница не найдена</h1><Link to="/boards">К списку досок</Link></main>;
}

class BoardBoundary extends React.Component {
  state = { error: false };

  static getDerivedStateFromError() {
    return { error: true };
  }

  render() {
    return this.state.error
      ? <main><p>Ошибка при открытии доски</p><button onClick={() => this.setState({ error: false })}>Попробовать снова</button></main>
      : this.props.children;
  }
}

function BoardRoute() {
  const { id } = useParams();
  return <BoardBoundary key={id}><Board id={id} notFound={<NotFound />} /></BoardBoundary>;
}

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('board-theme')
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  document.documentElement.dataset.theme = theme;

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('board-theme', next);
  }

  return (
    <BrowserRouter>
      <BoardProvider>
        <header><Link to="/boards">Доски задач</Link><button onClick={toggleTheme}>{theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}</button></header>
        <Suspense fallback={<p role="status">Загрузка…</p>}>
          <Routes>
            <Route path="/" element={<Navigate to="/boards" replace />} />
            <Route path="/boards" element={<Boards />} />
            <Route path="/boards/:id" element={<BoardRoute />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BoardProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(<App />);
