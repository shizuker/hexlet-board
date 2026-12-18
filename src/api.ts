export async function saveChange(): Promise<void> {
  const delay = 300 + Math.floor(Math.random() * 501);
  await new Promise(resolve => setTimeout(resolve, delay));
  if (Math.random() < 0.2) throw new Error('Изменение не сохранено');
}
