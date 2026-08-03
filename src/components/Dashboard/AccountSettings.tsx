import React, { useState } from 'react';
import {
  ShieldAlert, Download, Trash2, AlertTriangle, CheckCircle2, Loader2, FileJson
} from 'lucide-react';
import { exportAccountData, deleteAccount } from '../../lib/account';
import { auth, signOut } from '../../lib/supabaseClient';
import { navigate } from '../../App';

interface AccountSettingsProps {
  userProfile: any;
}

export function AccountSettings({ userProfile }: AccountSettingsProps) {
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [showDelete, setShowDelete] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const email = userProfile?.email || auth.currentUser?.email || '';

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setMessage(null);
    try {
      const data = await exportAccountData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hidi-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage('Your data export downloaded. Keep it somewhere safe.');
    } catch (e: any) {
      setError(e?.message || 'Could not export account data.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      setError('Type DELETE in capitals to confirm permanent account removal.');
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount('DELETE');
      localStorage.removeItem('hidi_user_profile');
      localStorage.removeItem('hidi_mock_user');
      localStorage.removeItem('hidi_api_token');
      await signOut(auth);
      window.location.assign('/');
    } catch (e: any) {
      setError(e?.message || 'Could not delete account.');
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl text-left">
      <div className="space-y-1">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-2">
          Privacy &amp; legal controls
        </h3>
        <p className="text-xs text-gray-500 leading-relaxed pt-2">
          Export a copy of your HIDI data or permanently delete your account. Deletion removes your login and profile.
          Payment records may be retained where required by law or for fraud prevention.
        </p>
      </div>

      {message && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-800 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          {message}
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-800 font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      <div className="p-4 border border-gray-200 rounded-xl bg-white space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-gray-50 text-gray-700">
            <FileJson className="w-4 h-4" />
          </div>
          <div className="flex-1 space-y-1">
            <h4 className="text-sm font-bold text-gray-900">Download my data</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              Get a JSON export of your profile, unlocks, engagements, and related records.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-60 transition-colors"
        >
          {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          {exporting ? 'Preparing export…' : 'Export account JSON'}
        </button>
      </div>

      <div className="p-4 border border-rose-200 rounded-xl bg-rose-50/40 space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-rose-100 text-rose-700">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="flex-1 space-y-1">
            <h4 className="text-sm font-bold text-rose-900">Delete account</h4>
            <p className="text-xs text-rose-800/80 leading-relaxed">
              Signed in as <strong>{email || 'unknown'}</strong>. This cannot be undone.
            </p>
          </div>
        </div>

        {!showDelete ? (
          <button
            type="button"
            onClick={() => setShowDelete(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-300 text-rose-700 text-xs font-bold hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete my account…
          </button>
        ) : (
          <div className="space-y-3 pt-1">
            <label className="block text-xs font-semibold text-rose-900">
              Type <span className="font-mono">DELETE</span> to confirm
            </label>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
              placeholder="DELETE"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Permanently delete
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDelete(false);
                  setConfirmText('');
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
