import type { RailwaySystem } from '../../../core/models/railway/railway_system';
import { resolve_asset_url } from '../../../lib/base_url';
import type { ModalService } from './modal_service';

export interface MapManifestEntry {
  name: string;
  title: string;
  url: string;
}

export interface ResponseLike {
  ok: boolean;
  status?: number;
  statusText?: string;
  json(): Promise<unknown>;
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<ResponseLike>;

function default_fetch(url: string, init?: RequestInit): Promise<ResponseLike> {
  return fetch(url, init);
}

function is_map_manifest_entry(value: unknown): value is MapManifestEntry {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.name === 'string' &&
    typeof entry.title === 'string' &&
    typeof entry.url === 'string'
  );
}

export async function fetch_map_manifest(
  fetch_impl: FetchLike = default_fetch,
  manifest_url = resolve_asset_url('/maps/index.json'),
): Promise<MapManifestEntry[]> {
  const response = await fetch_impl(manifest_url);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch map manifest: ${response.status ?? 'unknown'}`,
    );
  }
  const data = await response.json();
  if (!Array.isArray(data) || !data.every(is_map_manifest_entry)) {
    throw new Error('Invalid map manifest');
  }
  return data.map((entry) => ({
    name: entry.name,
    title: entry.title,
    url: resolve_asset_url(entry.url),
  }));
}

export function parse_railway_document(text: string): unknown {
  return JSON.parse(text) as unknown;
}

export function load_railway_from_text(
  railway: RailwaySystem,
  text: string,
): void {
  const data = parse_railway_document(text);
  railway.replace_from_dict(
    data as Parameters<RailwaySystem['replace_from_dict']>[0],
  );
}

export async function load_railway_from_url(
  railway: RailwaySystem,
  url: string,
  fetch_impl: FetchLike = default_fetch,
): Promise<void> {
  const response = await fetch_impl(url);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch map: ${url} (${response.status ?? 'unknown'})`,
    );
  }
  const data = await response.json();
  railway.replace_from_dict(
    data as Parameters<RailwaySystem['replace_from_dict']>[0],
  );
}

/**
 * Serialize the railway document in the same JSON shape and indentation as
 * Python's json.dump(railway.to_dict(), f, indent=4).
 */
export function serialize_railway(railway: RailwaySystem): string {
  return JSON.stringify(railway.to_dict(), null, 4);
}

export interface OpenedJsonFile {
  name: string;
  text: string;
  path: string;
}

export function pick_json_file_via_input(
  accept = '.json,application/json',
): Promise<OpenedJsonFile | null> {
  return new Promise<OpenedJsonFile | null>((resolve, reject) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = (): void => {
      if (!settled) {
        settled = true;
        input.remove();
      }
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        cleanup();
        resolve(null);
        return;
      }
      const name = file.name;
      file
        .text()
        .then((text) => {
          cleanup();
          resolve({ name, text, path: name });
        })
        .catch((error: unknown) => {
          cleanup();
          reject(error);
        });
    });
    input.addEventListener('cancel', () => {
      cleanup();
      resolve(null);
    });

    input.click();
  });
}

export function download_text_file(filename: string, text: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export interface WritableLike {
  write(data: string | Blob): Promise<void>;
  close(): Promise<void>;
}

export interface WritableFileHandleLike {
  name?: string;
  createWritable(): Promise<WritableLike>;
}

interface SavePickerWindow {
  showSaveFilePicker?: (options: unknown) => Promise<WritableFileHandleLike>;
}

async function save_with_picker(
  filename: string,
  text: string,
): Promise<WritableFileHandleLike | null> {
  if (typeof window === 'undefined') {
    return null;
  }
  const picker = (window as unknown as SavePickerWindow).showSaveFilePicker;
  if (typeof picker !== 'function') {
    return null;
  }
  let handle: WritableFileHandleLike;
  try {
    handle = await picker({
      suggestedName: filename,
      types: [
        {
          description: 'JSON files',
          accept: { 'application/json': ['.json'] },
        },
      ],
    });
  } catch (error) {
    if (
      error !== null &&
      typeof error === 'object' &&
      (error as { name?: string }).name === 'AbortError'
    ) {
      return null;
    }
    throw error;
  }
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
  return handle;
}

/**
 * File/dialog abstraction mirroring the desktop utilities in
 * shared/ui/utils/file_dialog.py plus save_file/mark_as_saved handling.
 */
export interface SetupFileIO {
  save_json_file(
    title: string,
    data: string,
    suggested_name: string,
  ): Promise<string | null>;
  write_existing_file(filepath: string, data: string): Promise<boolean>;
  open_json_file(
    title: string,
  ): Promise<{ path: string; text: string } | null>;
  confirm_unsaved_changes(
    title: string,
    message: string,
  ): Promise<boolean | null>;
}

export class BrowserSetupFileIO implements SetupFileIO {
  private readonly _handles = new Map<string, WritableFileHandleLike>();
  private readonly _modal: ModalService;

  constructor(modal: ModalService) {
    this._modal = modal;
  }

  async save_json_file(
    _title: string,
    data: string,
    suggested_name: string,
  ): Promise<string | null> {
    const handle = await save_with_picker(suggested_name, data);
    if (handle !== null) {
      const name = handle.name ?? suggested_name;
      this._handles.set(name, handle);
      return name;
    }
    download_text_file(suggested_name, data);
    return suggested_name;
  }

  async write_existing_file(filepath: string, data: string): Promise<boolean> {
    const handle = this._handles.get(filepath);
    if (handle === undefined) {
      return false;
    }
    const writable = await handle.createWritable();
    await writable.write(data);
    await writable.close();
    return true;
  }

  async open_json_file(
    _title: string,
  ): Promise<{ path: string; text: string } | null> {
    const opened = await pick_json_file_via_input();
    if (opened === null) {
      return null;
    }
    return { path: opened.path, text: opened.text };
  }

  confirm_unsaved_changes(
    title: string,
    message: string,
  ): Promise<boolean | null> {
    return this._modal.confirm_unsaved_changes(title, message);
  }
}
