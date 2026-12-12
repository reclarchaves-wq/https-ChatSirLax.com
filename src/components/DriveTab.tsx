import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Folder,
  HardDrive,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { OfflineStudyPack } from '../types';
import {
  DriveFileItem,
  clearDriveToken,
  connectGoogleDrive,
  deleteDriveFile,
  downloadDriveFile,
  findOrCreateSirLaxFolder,
  initDriveAuth,
  listDriveFiles,
  renameDriveFile,
  saveVisionVideoToDrive,
  subscribeDriveToken,
  uploadBlobToDrive,
} from '../services/driveService';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveTabProps {
  packs: OfflineStudyPack[];
  authUser: User | null;
}

type PendingMutation =
  | { type: 'delete'; file: DriveFileItem }
  | { type: 'rename'; file: DriveFileItem; nextName: string };

function formatFileSize(raw?: string): string {
  const bytes = Number(raw);
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Workspace Doc';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getReadableMime(mimeType: string): string {
  if (mimeType === 'application/vnd.google-apps.folder') return 'Folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType === 'application/pdf') return 'PDF';
  return 'File';
}

export const DriveTab: React.FC<DriveTabProps> = ({ packs, authUser }) => {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'app-folder'>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [sirLaxFolderId, setSirLaxFolderId] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubToken = subscribeDriveToken((tok) => {
      setAccessToken(tok);
      setNeedsAuth(!tok);
    });
    const unsubAuth = initDriveAuth(
      (_user, tok) => {
        setAccessToken(tok);
        setNeedsAuth(false);
      },
      () => {
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return () => {
      unsubToken();
      unsubAuth();
    };
  }, []);

  const loadFiles = useCallback(
    async (overrideFolderId?: string | null) => {
      if (!accessToken) return;
      setLoadingFiles(true);
      setErrorBanner(null);
      try {
        let targetFolder = overrideFolderId !== undefined ? overrideFolderId : activeFolderId;
        if (scopeFilter === 'app-folder' && !targetFolder) {
          const fid = sirLaxFolderId || (await findOrCreateSirLaxFolder());
          setSirLaxFolderId(fid);
          targetFolder = fid;
        }
        const items = await listDriveFiles({
          searchQuery: searchQuery.trim() || undefined,
          folderId: scopeFilter === 'app-folder' ? targetFolder || undefined : activeFolderId || undefined,
          pageSize: 35,
        });
        setFiles(items);
      } catch (err: any) {
        setErrorBanner(err?.message || 'Unable to load Google Drive files.');
      } finally {
        setLoadingFiles(false);
      }
    },
    [accessToken, activeFolderId, scopeFilter, sirLaxFolderId, searchQuery]
  );

  useEffect(() => {
    if (accessToken) {
      loadFiles();
    } else {
      setFiles([]);
    }
  }, [accessToken, scopeFilter, activeFolderId]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      const result = await connectGoogleDrive();
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      setStatusBanner(`Connected to Google Drive as ${result.user.email || result.user.displayName || 'your account'}.`);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorBanner('Google sign-in window was closed before finishing. Click Sign in with Google when ready.');
      } else {
        setErrorBanner(err?.message || 'Unable to connect Google Drive right now.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleUploadStudyPacks = async () => {
    setBusyAction('packs');
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      const folderId = sirLaxFolderId || (await findOrCreateSirLaxFolder());
      setSirLaxFolderId(folderId);

      const textSummary = [
        'CHAT SIR LAX - SAVED STUDY PACKS & DIY LESSONS',
        `Saved on: ${new Date().toLocaleString()}`,
        '',
        ...packs.map((pack, idx) =>
          [
            `${idx + 1}. ${pack.title} (${pack.grade})`,
            `Category: ${pack.category.toUpperCase()}`,
            `Description: ${pack.description}`,
            ...pack.content.map((lesson) =>
              [
                `   - ${lesson.title}: ${lesson.simpleExplanation}`,
                ...(lesson.steps || []).map((s) => `       * ${s}`),
              ].join('\n')
            ),
            '',
          ].join('\n')
        ),
      ].join('\n');

      const uploaded = await uploadBlobToDrive({
        name: `Chat-Sir-Lax-Study-Packs-${new Date().toISOString().slice(0, 10)}.txt`,
        mimeType: 'text/plain',
        blob: new Blob([textSummary], { type: 'text/plain' }),
        folderId,
      });

      setStatusBanner(`Saved "${uploaded.name}" inside your Google Drive ("Chat Sir Lax - Study & Community").`);
      await loadFiles();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to back up study packs to Google Drive.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveVisionVideo = async () => {
    setBusyAction('video');
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      const uploaded = await saveVisionVideoToDrive();
      setStatusBanner(
        `Saved "${uploaded.name}" to your Google Drive folder! You can open it on any school laptop or phone.`
      );
      await loadFiles();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Unable to upload the 20s vision video to Google Drive.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleLocalFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;

    setBusyAction('upload');
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      const folderId = sirLaxFolderId || (await findOrCreateSirLaxFolder());
      setSirLaxFolderId(folderId);
      const uploaded = await uploadBlobToDrive({
        name: picked.name,
        mimeType: picked.type || 'application/octet-stream',
        blob: picked,
        folderId,
      });
      setStatusBanner(`Uploaded "${uploaded.name}" to Google Drive.`);
      await loadFiles();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Unable to upload file to Google Drive.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadFile = async (file: DriveFileItem) => {
    setBusyAction(`dl-${file.id}`);
    setErrorBanner(null);
    try {
      await downloadDriveFile(file);
      setStatusBanner(`Downloaded "${file.name}".`);
    } catch (err: any) {
      setErrorBanner(err?.message || `Unable to download "${file.name}".`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutation) return;
    const mutation = pendingMutation;
    setBusyAction(`mut-${mutation.file.id}`);
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      if (mutation.type === 'delete') {
        await deleteDriveFile(mutation.file.id);
        setStatusBanner(`Deleted "${mutation.file.name}" from Google Drive.`);
      } else {
        const updated = await renameDriveFile(mutation.file.id, mutation.nextName);
        setStatusBanner(`Renamed file to "${updated.name}" in Google Drive.`);
      }
      setPendingMutation(null);
      await loadFiles();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Could not complete Google Drive update.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-4 px-3 sm:px-4 space-y-6">
      {/* Header Section */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
            School Files, Study Packs &amp; Kabacan Video Backup
          </p>
          <h2 className="text-2xl sm:text-3xl font-black text-stone-900 font-['Fredoka',sans-serif] mt-1">
            Google Drive Workspace
          </h2>
          <p className="text-sm text-stone-600 mt-1 max-w-2xl">
            Save the 20-second Kabacan vision video, back up offline study packs, and open or upload school files with your Google Drive account.
          </p>
        </div>

        {!needsAuth && accessToken && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
              Connected {authUser?.email ? `(${authUser.email})` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                clearDriveToken();
                setStatusBanner('Disconnected Google Drive session from memory.');
              }}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition cursor-pointer"
            >
              Disconnect Drive
            </button>
          </div>
        )}
      </div>

      {/* Needs Auth State -> Official Sign in with Google button */}
      {needsAuth || !accessToken ? (
        <div className="bg-white rounded-3xl border border-stone-200 p-8 sm:p-10 text-center space-y-5 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center mx-auto">
            <HardDrive size={30} />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="text-xl font-black text-stone-900 font-['Fredoka',sans-serif]">
              Connect Google Drive
            </h3>
            <p className="text-sm text-stone-600 leading-relaxed">
              Sign in with Google to grant permission to browse your Drive files, back up Chat Sir Lax study packs, and save your 20-second Kabacan video so you can present it easily on any device.
            </p>
          </div>

          <div className="flex justify-center pt-1">
            <GoogleSignInButton
              onClick={handleLogin}
              loading={isLoggingIn}
              label="Sign in with Google"
            />
          </div>

          {errorBanner && (
            <div className="max-w-lg mx-auto rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-900 flex items-center gap-2 text-left">
              <AlertCircle size={16} className="shrink-0 text-rose-700" />
              <span>{errorBanner}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Quick Save / Upload Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSaveVisionVideo}
              className="flex items-center gap-3 p-4 rounded-2xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-left shadow-xs transition cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                {busyAction === 'video' ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : (
                  <Video size={20} />
                )}
              </div>
              <div>
                <p className="text-sm font-extrabold">Save 20s Kabacan Video to Drive</p>
                <p className="text-xs text-amber-100">Uploads MP4 for Monday school briefing</p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleUploadStudyPacks}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white hover:bg-stone-50 disabled:opacity-60 border border-stone-200 text-stone-900 text-left shadow-xs transition cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                {busyAction === 'packs' ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : (
                  <BookOpenCheck size={20} />
                )}
              </div>
              <div>
                <p className="text-sm font-extrabold">Backup Offline Study Packs</p>
                <p className="text-xs text-stone-600">Saves {packs.length} packs as printable text</p>
              </div>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-3 p-4 rounded-2xl bg-white hover:bg-stone-50 disabled:opacity-60 border border-stone-200 text-stone-900 text-left shadow-xs transition cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                {busyAction === 'upload' ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : (
                  <Upload size={20} />
                )}
              </div>
              <div>
                <p className="text-sm font-extrabold">Upload School File to Drive</p>
                <p className="text-xs text-stone-600">PDFs, worksheets, photos, or videos</p>
              </div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleLocalFileSelected}
              className="hidden"
            />
          </div>

          {statusBanner && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-700" />
              <span>{statusBanner}</span>
            </div>
          )}

          {errorBanner && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-900 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-rose-700" />
              <span>{errorBanner}</span>
            </div>
          )}

          {/* Browser & Search Toolbar */}
          <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs">
            <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl border border-stone-200 self-start">
                <button
                  type="button"
                  onClick={() => {
                    setActiveFolderId(null);
                    setScopeFilter('all');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    scopeFilter === 'all'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  All Drive Files
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFolderId(null);
                    setScopeFilter('app-folder');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    scopeFilter === 'app-folder'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Chat Sir Lax Folder
                </button>
                {activeFolderId && (
                  <button
                    type="button"
                    onClick={() => setActiveFolderId(null)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-amber-700 hover:bg-amber-50 cursor-pointer"
                  >
                    Back to Root
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadFiles();
                }}
                className="flex items-center gap-2 w-full sm:w-auto"
              >
                <div className="relative flex-1 sm:w-64">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Drive files..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loadingFiles}
                  className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition cursor-pointer"
                >
                  Search
                </button>
                <button
                  type="button"
                  disabled={loadingFiles}
                  onClick={() => loadFiles()}
                  className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition cursor-pointer"
                  aria-label="Refresh Drive files"
                >
                  <RefreshCw size={16} className={loadingFiles ? 'animate-spin' : ''} />
                </button>
              </form>
            </div>

            {/* File List */}
            {loadingFiles ? (
              <div className="p-10 text-center text-stone-500 text-sm flex flex-col items-center gap-2">
                <Loader2 size={24} className="animate-spin text-sky-600" />
                <span>Loading your Google Drive files...</span>
              </div>
            ) : files.length === 0 ? (
              <div className="p-10 text-center text-stone-500 text-sm">
                No files found here yet. Use the buttons above to save the 20s Kabacan video or upload a file!
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {files.map((file) => {
                  const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                  const modified = file.modifiedTime
                    ? new Date(file.modifiedTime).toLocaleDateString()
                    : '';
                  return (
                    <div
                      key={file.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/70 transition"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                          {isFolder ? (
                            <Folder size={20} className="text-amber-600" />
                          ) : file.mimeType.startsWith('video/') ? (
                            <Video size={20} className="text-sky-600" />
                          ) : (
                            <FileText size={20} className="text-stone-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {isFolder ? (
                            <button
                              type="button"
                              onClick={() => setActiveFolderId(file.id)}
                              className="text-sm font-bold text-stone-900 hover:text-sky-700 truncate block text-left cursor-pointer"
                            >
                              {file.name}
                            </button>
                          ) : (
                            <p className="text-sm font-bold text-stone-900 truncate">{file.name}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mt-0.5">
                            <span>{getReadableMime(file.mimeType)}</span>
                            {!isFolder && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatFileSize(file.size)}</span>
                              </>
                            )}
                            {modified && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Updated {modified}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-xs font-bold text-stone-700 transition"
                          >
                            <ExternalLink size={13} />
                            <span>Open</span>
                          </a>
                        )}
                        {!isFolder && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleDownloadFile(file)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-xs font-bold text-stone-700 transition cursor-pointer"
                          >
                            {busyAction === `dl-${file.id}` ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Download size={13} />
                            )}
                            <span>Download</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            setPendingMutation({
                              type: 'rename',
                              file,
                              nextName: file.name,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-xs font-bold text-stone-700 transition cursor-pointer"
                        >
                          <Pencil size={13} />
                          <span>Rename</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => setPendingMutation({ type: 'delete', file })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-xs font-bold text-rose-700 transition cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Modal for Mutating/Destructive Google Drive Operations */}
      {pendingMutation && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-stone-200 shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-stone-900">
                {pendingMutation.type === 'delete'
                  ? 'Confirm Delete from Google Drive'
                  : 'Confirm Rename in Google Drive'}
              </h3>
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                aria-label="Cancel"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {pendingMutation.type === 'delete' ? (
                <p className="text-sm text-stone-700 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  <span className="font-bold text-stone-900">“{pendingMutation.file.name}”</span>{' '}
                  from your Google Drive? This action cannot be undone.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-stone-700">
                    Update the file name of{' '}
                    <span className="font-bold text-stone-900">“{pendingMutation.file.name}”</span>{' '}
                    in your Google Drive?
                  </p>
                  <input
                    type="text"
                    value={pendingMutation.nextName}
                    onChange={(e) =>
                      setPendingMutation({ ...pendingMutation, nextName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setPendingMutation(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    busyAction !== null ||
                    (pendingMutation.type === 'rename' && !pendingMutation.nextName.trim())
                  }
                  onClick={handleConfirmMutation}
                  className={`px-4 py-2 rounded-xl text-white text-sm font-bold transition cursor-pointer ${
                    pendingMutation.type === 'delete'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-sky-600 hover:bg-sky-700'
                  }`}
                >
                  {busyAction !== null
                    ? 'Processing...'
                    : pendingMutation.type === 'delete'
                    ? 'Confirm Delete'
                    : 'Confirm Rename'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
