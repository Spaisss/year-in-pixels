import { h } from '../dom';

export interface Sheet {
  body: HTMLElement;
  close(): void;
}

/** Нижняя панель на основе <dialog>. canClose спрашивается при закрытии пользователем. */
export function openSheet(
  label: string,
  options: { canClose?: () => boolean | Promise<boolean>; onClose?: () => void } = {},
): Sheet {
  const body = h('div', { class: 'sheet-body' });
  const dialog = h('dialog', { class: 'sheet', 'aria-label': label, tabindex: -1, autofocus: true }, body);
  let closed = false;

  const close = (): void => {
    if (closed) return;
    closed = true;
    options.onClose?.();
    dialog.classList.add('closing');
    setTimeout(() => {
      dialog.close();
      dialog.remove();
    }, 180);
  };
  const requestClose = async (): Promise<void> => {
    if (!options.canClose || (await options.canClose())) close();
  };

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    void requestClose();
  });
  // Нажатие мимо панели (по затемнению) приходит на сам dialog.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) void requestClose();
  });

  body.append(
    h('div', { class: 'grabber' }),
    h('button', { class: 'close', type: 'button', 'aria-label': 'Закрыть', onclick: () => void requestClose() }, '✕'),
  );
  document.body.append(dialog);
  dialog.showModal();
  return { body, close };
}

export function confirmDialog(title: string, text: string, action: string): Promise<boolean> {
  return new Promise((resolve) => {
    let answer = false;
    const sheet = openSheet(title, { onClose: () => resolve(answer) });
    const reply = (value: boolean) => () => {
      answer = value;
      sheet.close();
    };
    sheet.body.append(
      h('h2', {}, title),
      h('p', { class: 'muted' }, text),
      h('button', { class: 'btn danger', type: 'button', onclick: reply(true) }, action),
      h('button', { class: 'btn', type: 'button', onclick: reply(false) }, 'Отмена'),
    );
  });
}

let toastTimer = 0;

export function toast(text: string, action?: { label: string; run: () => void }): void {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const node = h(
    'div',
    { class: 'toast', role: 'status' },
    h('span', {}, text),
    action ? h('button', { type: 'button', onclick: action.run }, action.label) : null,
  );
  // Внутри открытого диалога, иначе уведомление окажется под затемнением.
  (document.querySelector('dialog[open]:not(.closing)') ?? document.body).append(node);
  if (!action) toastTimer = window.setTimeout(() => node.remove(), 3500);
}
