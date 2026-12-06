// @vitest-environment jsdom
import { signal } from '@preact/signals';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sv } from '../../i18n/sv';
import { renderWithI18n } from '../../test/renderWithI18n';
import { DataCard, type ImportResult } from './DataCard';

afterEach(cleanup);

function show() {
  const control = {
    backup: vi.fn(async () => {}),
    share: vi.fn(async () => {}),
    prepareImport: vi.fn(() => 'notPausljud' as const),
    eraseAll: vi.fn(async () => {}),
    lastBackup: signal<Date | null>(null),
  };
  renderWithI18n(<DataCard control={control} />);
  return control;
}

describe('#24 säkerhetskopia i inställningarna', () => {
  it('#24 säkerhetskopian sparas utan inloggning som standard', () => {
    const control = show();
    const login = screen.getByLabelText<HTMLInputElement>(sv['data.includeLogin']);
    expect(login.checked).toBe(false);
    expect(screen.queryByText(sv['data.includeLogin.warning'])).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: sv['data.backup'] }));
    expect(control.backup).toHaveBeenCalledWith(false);
  });

  it('#24 med inloggningen visas en varning', async () => {
    const control = show();
    fireEvent.click(screen.getByLabelText(sv['data.includeLogin']));
    expect(await screen.findByText(sv['data.includeLogin.warning'])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['data.backup'] }));
    expect(control.backup).toHaveBeenCalledWith(true);
  });
});

describe('#25 dela knappar och låtar', () => {
  it('#25 delningen skickas vidare', () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['data.share'] }));
    expect(control.share).toHaveBeenCalledOnce();
  });
});

describe('#26 import', () => {
  type Prepared = Exclude<ImportResult, string>;

  function showImport(result: Exclude<ImportResult, Prepared> | Omit<Prepared, 'confirm'>) {
    const confirm = vi.fn();
    const prepared = typeof result === 'string' ? result : { ...result, confirm };
    const control = {
      backup: vi.fn(async () => {}),
      share: vi.fn(async () => {}),
      prepareImport: vi.fn(() => prepared),
      eraseAll: vi.fn(async () => {}),
      lastBackup: signal<Date | null>(null),
    };
    renderWithI18n(<DataCard control={control} />);
    const file = new File(['{}'], 'pausljud.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText(sv['data.import']), { target: { files: [file] } });
    return { control, confirm };
  }

  it('#26 sammanfattningen visas och inget importeras förrän man bekräftar', async () => {
    const { control, confirm } = showImport({ kind: 'share', summary: { buttons: 7, tracks: 3 } });
    const text = sv['data.import.summary'].replace('{buttons}', '7').replace('{tracks}', '3');
    expect(await screen.findByText(text)).toBeTruthy();
    expect(control.prepareImport).toHaveBeenCalledWith('{}');
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: sv['data.import.confirm'] }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(await screen.findByText(sv['data.import.done'])).toBeTruthy();
  });

  it('#26 avbryt importerar inget', async () => {
    const { confirm } = showImport({ kind: 'backup', summary: { buttons: 1, tracks: 1 } });
    fireEvent.click(await screen.findByRole('button', { name: sv['data.import.cancel'] }));
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: sv['data.import.confirm'] })).toBeNull();
  });

  it('#26 en säkerhetskopia varnar att allt ersätts', async () => {
    showImport({ kind: 'backup', summary: { buttons: 1, tracks: 1 } });
    expect(await screen.findByText(sv['data.import.replacesAll'])).toBeTruthy();
  });

  it('#26 en fil som inte är från Pausljud ger tydligt fel', async () => {
    showImport('notPausljud');
    expect(await screen.findByText(sv['data.import.notPausljud'])).toBeTruthy();
    expect(screen.queryByRole('button', { name: sv['data.import.confirm'] })).toBeNull();
  });
});

describe('#27 radera alla lokala data', () => {
  it('#27 utan bekräftelse raderas ingenting', async () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['data.erase'] }));
    expect(await screen.findByText(sv['data.erase.question'])).toBeTruthy();
    expect(control.eraseAll).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: sv['data.erase.cancel'] }));
    expect(screen.queryByText(sv['data.erase.question'])).toBeNull();
    expect(control.eraseAll).not.toHaveBeenCalled();
  });

  it('#27 efter bekräftelse raderas allt', async () => {
    const control = show();
    fireEvent.click(screen.getByRole('button', { name: sv['data.erase'] }));
    fireEvent.click(await screen.findByRole('button', { name: sv['data.erase.confirm'] }));
    expect(control.eraseAll).toHaveBeenCalledOnce();
  });
});

describe('#37 senaste säkerhetskopian', () => {
  it('#37 utan säkerhetskopia står det att ingen gjorts', () => {
    show();
    expect(screen.getByText(sv['data.backup.never'])).toBeTruthy();
  });

  it('#37 datumet för senaste säkerhetskopian visas', async () => {
    const control = show();
    control.lastBackup.value = new Date(2026, 11, 5, 12);
    expect(await screen.findByText(/5 dec\.? 2026/)).toBeTruthy();
  });
});

describe('#30 lagring för ljudfiler', () => {
  it('#30 kortet visar hur mycket ljudfilerna använder', async () => {
    const audioBytes = signal<number | null>(null);
    renderWithI18n(
      <DataCard
        control={{
          backup: vi.fn(async () => {}),
          share: vi.fn(async () => {}),
          prepareImport: vi.fn(() => 'notPausljud' as const),
          eraseAll: vi.fn(async () => {}),
          lastBackup: signal<Date | null>(null),
          audioBytes,
        }}
      />,
    );
    expect(screen.queryByText(/MB/)).toBeNull();
    audioBytes.value = 2_500_000;
    expect(await screen.findByText(sv['local.usage'].replace('{size}', '2,5 MB'))).toBeTruthy();
  });
});

describe('#31 ZIP med ljudfiler', () => {
  function showWithAudio() {
    const control = {
      backup: vi.fn(async () => {}),
      share: vi.fn(async () => {}),
      prepareImport: vi.fn(() => 'notPausljud' as const),
      prepareArchive: vi.fn(async () => ({
        kind: 'share' as const,
        summary: { buttons: 2, tracks: 3, files: 1 },
        confirm: vi.fn(),
      })),
      eraseAll: vi.fn(async () => {}),
      lastBackup: signal<Date | null>(null),
      audioBytes: signal<number | null>(1_000),
    };
    renderWithI18n(<DataCard control={control} />);
    return control;
  }

  it('#31 delningen tar med ljudfilerna som standard', () => {
    const control = showWithAudio();
    fireEvent.click(screen.getByRole('button', { name: sv['data.share'] }));
    expect(control.share).toHaveBeenCalledWith(true);
  });

  it('#31 delningen kan lämna ljudfilerna', () => {
    const control = showWithAudio();
    fireEvent.click(screen.getByLabelText(sv['data.share.includeAudio']));
    fireEvent.click(screen.getByRole('button', { name: sv['data.share'] }));
    expect(control.share).toHaveBeenCalledWith(false);
  });

  it('#31 en ZIP läses som arkiv och sammanfattningen visar ljudfilerna', async () => {
    const control = showWithAudio();
    const file = new File([new Uint8Array([0x50, 0x4b])], 'pausljud.zip', {
      type: 'application/zip',
    });
    fireEvent.change(screen.getByLabelText(sv['data.import']), { target: { files: [file] } });
    const text = sv['data.import.summaryFiles']
      .replace('{buttons}', '2')
      .replace('{tracks}', '3')
      .replace('{files}', '1');
    expect(await screen.findByText(text)).toBeTruthy();
    expect(control.prepareArchive).toHaveBeenCalledOnce();
    expect(control.prepareImport).not.toHaveBeenCalled();
  });
});

describe('#177 lagringsraden i Data-kortet', () => {
  const control = () => ({
    backup: vi.fn(async () => {}),
    share: vi.fn(async () => {}),
    prepareImport: vi.fn(() => 'notPausljud' as const),
    eraseAll: vi.fn(async () => {}),
    lastBackup: signal<Date | null>(null),
  });

  it('#177 kortet säger om webbläsaren kan rensa', () => {
    renderWithI18n(<DataCard control={control()} persistence="denied" />);
    expect(screen.getByText(sv['storage.notPersisted'])).toBeTruthy();
  });

  it('#177 kortet säger om webbläsaren behåller data', () => {
    renderWithI18n(<DataCard control={control()} persistence="granted" />);
    expect(screen.getByText(sv['storage.persisted'])).toBeTruthy();
  });
});

describe('#249 dela med en länk', () => {
  it.each([
    ['copied', 'data.shareLink.copied'],
    ['failed', 'data.shareLink.failed'],
  ] as const)('#249 knappen skapar länken och visar när den %s', async (result, key) => {
    const shareLink = vi.fn(async () => result);
    renderWithI18n(
      <DataCard
        control={{
          backup: vi.fn(async () => {}),
          share: vi.fn(async () => {}),
          shareLink,
          prepareImport: vi.fn(() => 'notPausljud' as const),
          eraseAll: vi.fn(async () => {}),
          lastBackup: signal<Date | null>(null),
        }}
      />,
    );
    expect(screen.getByText(sv['data.shareLink.hint'])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: sv['data.shareLink'] }));
    expect(shareLink).toHaveBeenCalledOnce();
    expect(await screen.findByText(sv[key])).toBeTruthy();
  });
});
