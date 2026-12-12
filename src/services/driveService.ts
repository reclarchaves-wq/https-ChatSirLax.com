import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import { auth, driveGoogleProvider } from '../firebase';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
}

const SIR_LAX_FOLDER_NAME = 'Chat Sir Lax - Study & Community';

// Access token is cached strictly in memory (never in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
const tokenListeners = new Set<(token: string | null) => void>();

function notifyTokenListeners() {
  tokenListeners.forEach((cb) => {
    try {
      cb(cachedAccessToken);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeDriveToken(cb: (token: string | null) => void): () => void {
  tokenListeners.add(cb);
  cb(cachedAccessToken);
  return () => {
    tokenListeners.delete(cb);
  };
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        notifyTokenListeners();
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      notifyTokenListeners();
      if (onAuthFailure) onAuthFailure();
    }
  });
}

export function clearDriveToken(): void {
  cachedAccessToken = null;
  notifyTokenListeners();
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export async function connectGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, driveGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive permission token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    notifyTokenListeners();
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('Please connect your Google Drive account first.');
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    notifyTokenListeners();
    throw new Error('Your Google Drive session expired. Please sign in with Google again.');
  }
  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    const msg =
      errJson?.error?.message || `Google Drive request failed (status ${res.status}).`;
    throw new Error(msg);
  }
  return res;
}

export async function findOrCreateSirLaxFolder(): Promise<string> {
  const safeName = SIR_LAX_FOLDER_NAME.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`
  );
  const searchData = await searchRes.json();
  if (Array.isArray(searchData.files) && searchData.files.length > 0) {
    return String(searchData.files[0].id);
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: SIR_LAX_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = await createRes.json();
  return String(created.id);
}

export async function listDriveFiles(params?: {
  searchQuery?: string;
  folderId?: string;
  pageSize?: number;
}): Promise<DriveFileItem[]> {
  const clauses = ['trashed = false'];
  if (params?.folderId) {
    const safeFolder = params.folderId.replace(/'/g, "\\'");
    clauses.push(`'${safeFolder}' in parents`);
  }
  if (params?.searchQuery && params.searchQuery.trim()) {
    const safeSearch = params.searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${safeSearch}'`);
  }

  const q = encodeURIComponent(clauses.join(' and '));
  const pageSize = params?.pageSize ?? 30;
  const url =
    `https://www.googleapis.com/drive/v3/files?q=${q}` +
    `&orderBy=folder,modifiedTime%20desc` +
    `&pageSize=${pageSize}` +
    `&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents)`;

  const res = await driveFetch(url);
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadBlobToDrive(params: {
  name: string;
  mimeType: string;
  blob: Blob;
  folderId?: string;
}): Promise<DriveFileItem> {
  const metadata: Record<string, any> = {
    name: params.name,
    mimeType: params.mimeType,
  };
  if (params.folderId) {
    metadata.parents = [params.folderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', params.blob, params.name);

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function saveVisionVideoToDrive(): Promise<DriveFileItem> {
  const videoRes = await fetch('/downloads/chat-sir-lax-kabacan-20s.mp4');
  if (!videoRes.ok) {
    throw new Error('Could not load the 20-second vision video file for upload.');
  }
  const blob = await videoRes.blob();
  const folderId = await findOrCreateSirLaxFolder();
  return uploadBlobToDrive({
    name: 'Chat-Sir-Lax-Kabacan-20s-Vision.mp4',
    mimeType: 'video/mp4',
    blob,
    folderId,
  });
}

export async function downloadDriveFile(file: DriveFileItem): Promise<void> {
  const isGoogleDoc = file.mimeType.startsWith('application/vnd.google-apps.');
  let downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
  let downloadName = file.name;

  if (isGoogleDoc) {
    if (file.mimeType === 'application/vnd.google-apps.folder') {
      throw new Error('Folders cannot be downloaded directly as a single file.');
    }
    const exportMime =
      file.mimeType === 'application/vnd.google-apps.spreadsheet'
        ? 'text/csv'
        : 'application/pdf';
    const ext = exportMime === 'text/csv' ? '.csv' : '.pdf';
    if (!downloadName.toLowerCase().endsWith(ext)) {
      downloadName += ext;
    }
    downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(exportMime)}`;
  }

  const res = await driveFetch(downloadUrl);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = downloadName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}

export async function renameDriveFile(fileId: string, newName: string): Promise<DriveFileItem> {
  const cleanName = newName.trim();
  if (!cleanName) {
    throw new Error('Please provide a valid file name.');
  }
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cleanName }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
}
