import type { NotebookApi } from './model';

declare global {
  interface Window {
    notebook: NotebookApi;
  }
}
