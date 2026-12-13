import { useState, useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/features/auth/AuthContext';
import {
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  useSettings,
  useUpdateSettings
} from '@/lib/queries';
import type { CreatedApiKey } from '@/lib/types';

const card = { background: '#f4ecdc', border: '1px solid #ddcfb0', borderRadius: 12, padding: '28px 30px' };
const label = { fontSize: 10.5, letterSpacing: '.22em', textTransform: 'uppercase' as const, color: '#a2906f', marginBottom: 10 };
const inputStyle = { fontFamily: "'Spline Sans'", fontSize: 15, padding: '12px 14px', border: '1px solid #d3c3a1', borderRadius: 8, background: '#f6efe1', color: '#221b13', outline: 'none', width: '100%' };
const btnPrimary = { padding: '12px 26px', border: 'none', borderRadius: 9, background: '#221b13', color: '#f3ecdf', fontFamily: "'Spline Sans'", fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const btnGhost = { padding: '12px 26px', border: '1px solid #d3c3a1', borderRadius: 9, background: 'transparent', color: '#7a6e58', fontFamily: "'Spline Sans'", fontSize: 14, cursor: 'pointer' };

function formatShortDate(iso: string | null) {
  if (!iso) return 'Never used';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { data: apiKeys, isLoading: keysLoading } = useApiKeys();
  const createApiKey = useCreateApiKey();
  const revokeApiKey = useRevokeApiKey();

  const [goal, setGoal] = useState('');
  const [saved, setSaved] = useState(false);

  const [keyName, setKeyName] = useState('');
  const [newKey, setNewKey] = useState<CreatedApiKey | null>(null);
  const [copied, setCopied] = useState(false);
  const [keyError, setKeyError] = useState('');

  useEffect(() => {
    if (settings?.yearlyGoal != null) setGoal(String(settings.yearlyGoal));
  }, [settings?.yearlyGoal]);

  async function saveGoal() {
    const n = parseInt(goal, 10);
    if (!n || n < 0) return;
    await update.mutateAsync({ yearlyGoal: n });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleCreateKey() {
    const trimmed = keyName.trim();
    if (!trimmed) return;
    setKeyError('');
    try {
      const created = await createApiKey.mutateAsync(trimmed);
      setNewKey(created);
      setKeyName('');
      setCopied(false);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Failed to create API key');
    }
  }

  async function handleCopyKey() {
    if (!newKey) return;
    await navigator.clipboard.writeText(newKey.key);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRevokeKey(id: string) {
    setKeyError('');
    try {
      await revokeApiKey.mutateAsync(id);
      if (newKey?.id === id) setNewKey(null);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Failed to revoke API key');
    }
  }

  async function handleExport() {
    const a = document.createElement('a');
    a.href = '/api/books/export';
    a.download = '';
    a.click();
  }

  return (
    <AppShell>
      <section className="page-pad-sm" style={{ maxWidth: 680, animation: 'fadeUp .5s ease both' }}>
        <div style={{ fontSize: 11, letterSpacing: '.34em', textTransform: 'uppercase', color: '#b15539', marginBottom: 16 }}>Preferences</div>
        <h1 style={{ fontFamily: "'Newsreader', serif", fontWeight: 400, fontSize: 'clamp(32px,5vw,52px)', letterSpacing: '-.02em', lineHeight: 1, marginBottom: 32, color: '#221b13' }}>Settings</h1>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Account */}
          <div style={card}>
            <div style={label}>Account</div>
            <div style={{ fontFamily: "'Newsreader', serif", fontSize: 22, color: '#221b13', marginBottom: 4 }}>{user?.displayName}</div>
            <div style={{ fontSize: 13, color: '#9a8a6c' }}>@{user?.username}</div>
          </div>

          {/* Yearly goal */}
          <div style={card}>
            <div style={label}>Yearly reading goal</div>
            <p style={{ fontSize: 14, color: '#7a6e58', marginBottom: 16, fontFamily: "'Newsreader', serif", fontStyle: 'italic' }}>How many books do you want to read this year?</p>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <input
                type="number" min={1} max={500} value={goal}
                onChange={e => setGoal(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveGoal()}
                placeholder="e.g. 24"
                style={{ ...inputStyle, width: 120 }}
              />
              <button onClick={saveGoal} disabled={update.isPending} style={btnPrimary}>
                {update.isPending ? '…' : 'Save'}
              </button>
              {saved && <span style={{ fontFamily: "'Newsreader', serif", fontStyle: 'italic', color: '#1f8a5b', fontSize: 15 }}>Saved!</span>}
            </div>
          </div>

          {/* API Keys */}
          <div style={card}>
            <div style={label}>API keys</div>
            <p style={{ fontSize: 14, color: '#7a6e58', marginBottom: 16, fontFamily: "'Newsreader', serif", fontStyle: 'italic' }}>
              Create a key so your AI or local Proxmox automations can read and update your Shelf via <code style={{ fontFamily: 'monospace', fontStyle: 'normal', fontSize: 12 }}>X-API-Key</code> or <code style={{ fontFamily: 'monospace', fontStyle: 'normal', fontSize: 12 }}>Authorization: Bearer</code>.
            </p>

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                maxLength={80}
                value={keyName}
                onChange={e => setKeyName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCreateKey()}
                placeholder="e.g. Proxmox AI"
                style={{ ...inputStyle, flex: '1 1 220px', width: 'auto' }}
              />
              <button
                onClick={handleCreateKey}
                disabled={createApiKey.isPending || !keyName.trim()}
                style={{ ...btnPrimary, opacity: !keyName.trim() ? 0.5 : 1 }}
              >
                {createApiKey.isPending ? '…' : 'Generate key'}
              </button>
            </div>

            {keyError && (
              <p style={{ marginTop: 12, fontSize: 13, color: '#b15539' }}>{keyError}</p>
            )}

            {newKey && (
              <div style={{ marginTop: 16, padding: 16, borderRadius: 8, background: '#efe5d0', border: '1px solid #c9b58f' }}>
                <div style={{ fontSize: 12, color: '#7a6e58', marginBottom: 8 }}>
                  Copy <strong>{newKey.name}</strong> now — it won&apos;t be shown again.
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <code style={{ flex: '1 1 240px', fontSize: 12.5, padding: '9px 12px', borderRadius: 6, background: '#f6efe1', border: '1px solid #d3c3a1', color: '#221b13', wordBreak: 'break-all' }}>
                    {newKey.key}
                  </code>
                  <button onClick={handleCopyKey} style={{ ...btnPrimary, padding: '9px 16px', fontSize: 13 }}>
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button onClick={() => setNewKey(null)} style={{ ...btnGhost, padding: '9px 14px', fontSize: 13 }}>
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {keysLoading ? (
                <div style={{ fontSize: 13, color: '#9a8a6c' }}>Loading keys…</div>
              ) : !apiKeys || apiKeys.length === 0 ? (
                <div style={{ fontSize: 13, color: '#9a8a6c', fontFamily: "'Newsreader', serif", fontStyle: 'italic' }}>
                  No API keys yet.
                </div>
              ) : (
                apiKeys.map(k => (
                  <div
                    key={k.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: '#f6efe1',
                      border: '1px solid #e2d5b8',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 500, color: '#221b13' }}>{k.name}</div>
                      <div style={{ fontSize: 12, color: '#8a7a5c', marginTop: 2 }}>
                        <code style={{ fontFamily: 'monospace' }}>{k.keyPrefix}…</code> · Created {formatShortDate(k.createdAt)} · {k.lastUsedAt ? `Last used ${formatShortDate(k.lastUsedAt)}` : 'Never used'}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRevokeKey(k.id)}
                      disabled={revokeApiKey.isPending}
                      style={{ ...btnGhost, padding: '7px 14px', fontSize: 12.5, color: '#b15539', borderColor: 'rgba(177,85,57,.4)' }}
                    >
                      Revoke
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Export */}
          <div style={card}>
            <div style={label}>Data export</div>
            <p style={{ fontSize: 14, color: '#7a6e58', marginBottom: 16, fontFamily: "'Newsreader', serif", fontStyle: 'italic' }}>Download your entire library as JSON.</p>
            <button onClick={handleExport} style={btnGhost}>Export library</button>
          </div>

          {/* Sign out */}
          <div style={card}>
            <div style={label}>Session</div>
            <p style={{ fontSize: 14, color: '#7a6e58', marginBottom: 16, fontFamily: "'Newsreader', serif", fontStyle: 'italic' }}>Sign out of your reading account.</p>
            <button onClick={logout} style={{ ...btnGhost, color: '#b15539', borderColor: 'rgba(177,85,57,.4)' }}>Sign out</button>
          </div>

        </div>
      </section>
    </AppShell>
  );
}
