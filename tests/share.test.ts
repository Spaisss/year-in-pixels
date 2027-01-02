import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareOrDownload } from '../src/share';

const file = new File(['{}'], 'backup.json', { type: 'application/json' });

function setup(navigatorStub: object) {
  const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
  vi.stubGlobal('navigator', navigatorStub);
  vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
  return link;
}
afterEach(() => vi.unstubAllGlobals());

describe('передача файла', () => {
  it('открывает меню «Поделиться»', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const link = setup({ canShare: () => true, share });
    expect(await shareOrDownload(file)).toBe('shared');
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(link.click).not.toHaveBeenCalled();
  });

  it('не скачивает, если пользователь закрыл меню', async () => {
    const link = setup({ canShare: () => true, share: () => Promise.reject(new DOMException('', 'AbortError')) });
    expect(await shareOrDownload(file)).toBe('cancelled');
    expect(link.click).not.toHaveBeenCalled();
  });

  it.each<[string, object]>([
    ['share недоступен', {}],
    ['файл не поддерживается', { canShare: () => false }],
    ['share отказал', { canShare: () => true, share: () => Promise.reject(new DOMException('', 'NotAllowedError')) }],
  ])('скачивает, когда %s', async (_name, stub) => {
    const link = setup(stub);
    expect(await shareOrDownload(file)).toBe('downloaded');
    expect(link.download).toBe('backup.json');
    expect(link.click).toHaveBeenCalled();
  });
});
