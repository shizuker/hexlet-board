// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { saveChange } from './api';
import Board from './Board';
import { BoardProvider } from './store';

vi.mock('./api', () => ({ saveChange: vi.fn().mockResolvedValue(undefined) }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

function openBoard() {
  render(<MemoryRouter><BoardProvider><Board id="demo" /></BoardProvider></MemoryRouter>);
}

function addCard() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Новая карточка' })[0]);
  fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Сделать тест' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
}

it('создаёт карточку, перетаскивает в другую колонку и отменяет перенос через Ctrl+Z', async () => {
  openBoard();
  fireEvent.change(screen.getByLabelText('Название колонки'), { target: { value: 'Готово' } });
  fireEvent.click(screen.getByRole('button', { name: 'Создать колонку' }));
  addCard();

  const todo = screen.getByRole('region', { name: 'К выполнению' });
  const done = screen.getByRole('region', { name: 'Готово' });
  const data = new Map();
  const dataTransfer = { setData: (key, value) => data.set(key, value), getData: key => data.get(key) };
  fireEvent.dragStart(within(todo).getByRole('button', { name: 'Сделать тест' }), { dataTransfer });
  fireEvent.drop(within(done).getByText('Сюда можно перетащить карточку'), { dataTransfer });
  expect(within(done).getByRole('button', { name: 'Сделать тест' })).toBeTruthy();

  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  expect(within(todo).getByRole('button', { name: 'Сделать тест' })).toBeTruthy();
  expect(within(done).queryByRole('button', { name: 'Сделать тест' })).toBeNull();
  await waitFor(() => expect(saveChange).toHaveBeenCalledTimes(4));
});

it('при ошибке показывает тост и откатывает добавление', async () => {
  saveChange.mockRejectedValueOnce(new Error('Ошибка сохранения'));
  openBoard();
  addCard();
  expect(screen.getByRole('button', { name: 'Сделать тест' })).toBeTruthy();
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Сделать тест' })).toBeNull();
});
