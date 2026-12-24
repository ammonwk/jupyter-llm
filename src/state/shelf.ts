import { tidy } from '../engine/tidy.ts';
import type { Notebook } from '../engine/types.ts';

/** Notebooks are kept in this browser and nowhere else. */
const opened = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('satellyte', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('notebooks', { keyPath: 'id' });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error!);
});
opened.catch(() => {}); // Private windows can say no. Everything still works, it just isn't kept.

async function shelf<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  try {
    const store = (await opened).transaction('notebooks', mode).objectStore('notebooks');
    return await new Promise((resolve, reject) => {
      const request = work(store);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error!);
    });
  } catch {
    return null;
  }
}

export const put = (notebook: Notebook) => shelf('readwrite', (store) => store.put(notebook));
export const drop = (id: string) => shelf('readwrite', (store) => store.delete(id));
export const take = async (id: string) => {
  const found = await shelf('readonly', (store) => store.get(id) as IDBRequest<Notebook | undefined>);
  return found ? tidy(found) : null;
};
export const list = async () =>
  ((await shelf('readonly', (store) => store.getAll() as IDBRequest<Notebook[]>)) ?? [])
    .map(({ id, title, edited }) => ({ id, title, edited }))
    .sort((a, b) => b.edited - a.edited);
