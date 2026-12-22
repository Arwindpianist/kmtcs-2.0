'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from 'next-auth/react';
import DataTable from '@/app/components/admin/DataTable';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import {
  AdminActionButton,
  AdminBadge,
  AdminDeleteButton,
  AdminPageHeader,
  AdminPageShell,
  AdminPanel,
  AdminPrimaryButton,
  AdminSecondaryButton,
  adminFieldClass,
} from '@/app/components/admin/AdminUI';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '@/app/components/ui/input-otp';
import { REGEXP_ONLY_DIGITS } from 'input-otp';

type TotpStatus = {
  enabled: boolean;
  pending: boolean;
  locked: boolean;
  encryptionReady: boolean;
};

type BotRow = {
  id: string;
  name: string;
  description: string | null;
  role: 'admin' | 'editor';
  tokenPrefix: string;
  createdAt: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  status: 'active' | 'expired' | 'revoked';
};

type PendingAction =
  | { type: 'create' }
  | { type: 'rotate'; bot: BotRow }
  | { type: 'revoke'; bot: BotRow }
  | { type: 'delete'; bot: BotRow }
  | { type: 'update'; bot: BotRow };

function TotpCodeInput({
  id,
  value,
  onChange,
  disabled,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <InputOTP
      id={id}
      maxLength={6}
      value={value}
      onChange={onChange}
      pattern={REGEXP_ONLY_DIGITS}
      inputMode="numeric"
      autoComplete="one-time-code"
      disabled={disabled}
      autoFocus={autoFocus}
      aria-label="6-digit authenticator code"
    >
      <InputOTPGroup>
        <InputOTPSlot index={0} className="h-11 w-11 text-base" />
        <InputOTPSlot index={1} className="h-11 w-11 text-base" />
        <InputOTPSlot index={2} className="h-11 w-11 text-base" />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot index={3} className="h-11 w-11 text-base" />
        <InputOTPSlot index={4} className="h-11 w-11 text-base" />
        <InputOTPSlot index={5} className="h-11 w-11 text-base" />
      </InputOTPGroup>
    </InputOTP>
  );
}

export default function BotsPage() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totp, setTotp] = useState<TotpStatus | null>(null);
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [setupCode, setSetupCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [resetRecovery, setResetRecovery] = useState('');
  const [bots, setBots] = useState<BotRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    role: 'admin' as 'admin' | 'editor',
    expiry: '7d',
  });
  const [editingBot, setEditingBot] = useState<BotRow | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const statusTone = useMemo(
    () =>
      ({
        active: 'emerald',
        expired: 'amber',
        revoked: 'rose',
      }) as const,
    []
  );

  useEffect(() => {
    const boot = async () => {
      try {
        const session = await getSession();
        if (!session?.user || session.user.isBot || session.user.role !== 'admin') {
          router.replace('/admin');
          return;
        }
        setAllowed(true);
        await Promise.all([loadTotp(), loadBots()]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load bots');
      } finally {
        setLoading(false);
      }
    };
    boot();
  }, [router]);

  async function loadTotp() {
    const response = await fetch('/api/admin/totp');
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Failed to load TOTP status');
    setTotp(payload.data);
  }

  async function loadBots() {
    const response = await fetch('/api/admin/bots');
    const payload = await response.json();
    if (!response.ok) {
      if (response.status === 401) return;
      throw new Error(payload.error || 'Failed to load bots');
    }
    setBots(payload.data || []);
  }

  async function startSetup() {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch('/api/admin/totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup' }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to start TOTP setup');
      setSetupSecret(payload.data.secret);
      setQrDataUrl(payload.data.qrDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start TOTP setup');
    } finally {
      setBusy(false);
    }
  }

  async function confirmSetup(e: React.FormEvent) {
    e.preventDefault();
    if (setupCode.length !== 6) return;
    setError(null);
    setBusy(true);
    try {
      const response = await fetch('/api/admin/totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', code: setupCode }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to confirm TOTP');
      setRecoveryCodes(payload.data.recoveryCodes || []);
      setSetupSecret(null);
      setQrDataUrl(null);
      setSetupCode('');
      await loadTotp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm TOTP');
    } finally {
      setBusy(false);
    }
  }

  async function resetTotp(e: React.FormEvent) {
    e.preventDefault();
    if (resetCode.length !== 6 && !resetRecovery.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const response = await fetch('/api/admin/totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset',
          code: resetCode || undefined,
          recoveryCode: resetRecovery || undefined,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to reset TOTP');
      setResetCode('');
      setResetRecovery('');
      setRecoveryCodes(null);
      await loadTotp();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset TOTP');
    } finally {
      setBusy(false);
    }
  }

  async function runPendingAction(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingAction) return;
    if (totpCode.length !== 6) return;
    setError(null);
    setBusy(true);
    try {
      if (pendingAction.type === 'create') {
        const response = await fetch('/api/admin/bots', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...formData, totpCode }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to create bot');
        setIssuedToken(payload.token);
        setShowForm(false);
        setFormData({ name: '', description: '', role: 'admin', expiry: '7d' });
      }
      if (pendingAction.type === 'rotate') {
        const response = await fetch(`/api/admin/bots/${pendingAction.bot.id}/rotate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ totpCode }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to replace token');
        setIssuedToken(payload.token);
      }
      if (pendingAction.type === 'revoke') {
        const response = await fetch(`/api/admin/bots/${pendingAction.bot.id}/revoke`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ totpCode }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to revoke bot');
      }
      if (pendingAction.type === 'delete') {
        const response = await fetch(`/api/admin/bots/${pendingAction.bot.id}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ totpCode }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to delete bot');
      }
      if (pendingAction.type === 'update') {
        const response = await fetch(`/api/admin/bots/${pendingAction.bot.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            totpCode,
            role: formData.role,
            expiry: formData.expiry,
            name: formData.name,
            description: formData.description,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to update bot');
        setEditingBot(null);
        setShowForm(false);
      }
      setPendingAction(null);
      setTotpCode('');
      await loadBots();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  if (!allowed || loading) {
    return <AdminTablePageSkeleton />;
  }

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Bots"
        description="Create replaceable access tokens for testing bots. Managing bots requires your authenticator code."
        actions={
          totp?.enabled && !showForm ? (
            <AdminPrimaryButton onClick={() => setShowForm(true)}>Add bot</AdminPrimaryButton>
          ) : undefined
        }
      />

      {error ? (
        <div className="mb-6 rounded-lg border border-red-400 bg-red-100 p-4 text-red-700">{error}</div>
      ) : null}

      {!totp?.encryptionReady ? (
        <AdminPanel title="Encryption key missing">
          <p className="text-sm text-slate-600">
            Set BOT_TOKEN_ENCRYPTION_KEY before TOTP or bot tokens can be used.
          </p>
        </AdminPanel>
      ) : null}

      {totp?.encryptionReady && !totp.enabled ? (
        <AdminPanel title="Set up authenticator">
          {!setupSecret ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Generate a TOTP secret, scan the QR code, then confirm with one valid 6-digit code.
              </p>
              <AdminPrimaryButton onClick={startSetup} disabled={busy}>
                {busy ? 'Generating…' : 'Generate TOTP secret'}
              </AdminPrimaryButton>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={confirmSetup}>
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrDataUrl} alt="TOTP QR code" className="h-44 w-44 rounded-lg border" />
              ) : null}
              <p className="break-all font-mono text-sm text-slate-700">{setupSecret}</p>
              <TotpCodeInput
                id="totp-setup-code"
                value={setupCode}
                onChange={setSetupCode}
                disabled={busy}
                autoFocus
              />
              <AdminPrimaryButton type="submit" disabled={busy || setupCode.length !== 6}>
                Confirm and enable
              </AdminPrimaryButton>
            </form>
          )}
        </AdminPanel>
      ) : null}

      {recoveryCodes ? (
        <AdminPanel title="Recovery codes">
          <p className="mb-3 text-sm text-amber-800">
            Store these codes now. They are shown once and can only be used to reset TOTP.
          </p>
          <ul className="grid gap-2 font-mono text-sm sm:grid-cols-2">
            {recoveryCodes.map((code) => (
              <li key={code} className="rounded-lg bg-slate-50 px-3 py-2">
                {code}
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <AdminSecondaryButton onClick={() => setRecoveryCodes(null)}>I saved these codes</AdminSecondaryButton>
          </div>
        </AdminPanel>
      ) : null}

      {issuedToken ? (
        <AdminPanel title="New bot token">
          <p className="mb-3 text-sm text-amber-800">
            Copy this token now. It will not be shown again.
          </p>
          <p className="break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm">{issuedToken}</p>
          <div className="mt-4 flex gap-2">
            <AdminPrimaryButton
              onClick={async () => {
                await navigator.clipboard.writeText(issuedToken);
              }}
            >
              Copy token
            </AdminPrimaryButton>
            <AdminSecondaryButton onClick={() => setIssuedToken(null)}>Done</AdminSecondaryButton>
          </div>
        </AdminPanel>
      ) : null}

      {totp?.enabled && showForm ? (
        <AdminPanel title={editingBot ? 'Edit bot' : 'Add bot'}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setPendingAction(editingBot ? { type: 'update', bot: editingBot } : { type: 'create' });
            }}
          >
            <input
              className={adminFieldClass}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Bot name"
              required
            />
            <input
              className={adminFieldClass}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Description"
            />
            <Select
              value={formData.role}
              onValueChange={(value) => setFormData({ ...formData, role: value as 'admin' | 'editor' })}
            >
              <SelectTrigger className={adminFieldClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="editor">Editor</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={formData.expiry}
              onValueChange={(value) => setFormData({ ...formData, expiry: value })}
            >
              <SelectTrigger className={adminFieldClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1d">1 day</SelectItem>
                <SelectItem value="7d">7 days</SelectItem>
                <SelectItem value="30d">30 days</SelectItem>
                <SelectItem value="none">No expiry</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex justify-end gap-2">
              <AdminSecondaryButton
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingBot(null);
                }}
              >
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit">Continue</AdminPrimaryButton>
            </div>
          </form>
        </AdminPanel>
      ) : null}

      {totp?.enabled && !showForm ? (
        <DataTable
          data={bots}
          columns={[
            { key: 'name', label: 'Bot', sortable: true },
            {
              key: 'status',
              label: 'Status',
              render: (bot: BotRow) => <AdminBadge tone={statusTone[bot.status]}>{bot.status}</AdminBadge>,
            },
            { key: 'tokenPrefix', label: 'Prefix' },
            {
              key: 'role',
              label: 'Role',
              render: (bot: BotRow) => (
                <AdminBadge tone={bot.role === 'admin' ? 'purple' : 'sky'}>{bot.role}</AdminBadge>
              ),
            },
            {
              key: 'expiresAt',
              label: 'Expiry',
              render: (bot: BotRow) =>
                bot.expiresAt ? new Date(bot.expiresAt).toLocaleString('en-GB') : 'None',
            },
            {
              key: 'createdAt',
              label: 'Created',
              render: (bot: BotRow) => new Date(bot.createdAt).toLocaleString('en-GB'),
            },
            {
              key: 'lastUsedAt',
              label: 'Last used',
              render: (bot: BotRow) =>
                bot.lastUsedAt
                  ? `${new Date(bot.lastUsedAt).toLocaleString('en-GB')}${bot.lastUsedIp ? ` · ${bot.lastUsedIp}` : ''}`
                  : 'Never',
            },
          ]}
          searchable
          searchPlaceholder="Search bots..."
          pageSize={25}
          emptyMessage="No bots yet."
          actions={(bot: BotRow) => (
            <>
              <AdminActionButton
                onClick={() => {
                  setEditingBot(bot);
                  setFormData({
                    name: bot.name,
                    description: bot.description || '',
                    role: bot.role,
                    expiry: '7d',
                  });
                  setShowForm(true);
                }}
              >
                Edit
              </AdminActionButton>
              <AdminActionButton
                disabled={bot.status === 'revoked'}
                onClick={() => setPendingAction({ type: 'rotate', bot })}
              >
                Replace token
              </AdminActionButton>
              <AdminActionButton
                disabled={bot.status === 'revoked'}
                onClick={() => setPendingAction({ type: 'revoke', bot })}
              >
                Revoke
              </AdminActionButton>
              <AdminDeleteButton onClick={() => setPendingAction({ type: 'delete', bot })} />
            </>
          )}
        />
      ) : null}

      {totp?.enabled ? (
        <div className="mt-8">
          <AdminPanel title="Reset TOTP">
            <form className="space-y-3" onSubmit={resetTotp}>
              <TotpCodeInput
                id="totp-reset-code"
                value={resetCode}
                onChange={setResetCode}
                disabled={busy}
              />
              <input
                className={adminFieldClass}
                value={resetRecovery}
                onChange={(e) => setResetRecovery(e.target.value)}
                placeholder="Or a recovery code"
              />
              <AdminSecondaryButton
                type="submit"
                disabled={busy || (resetCode.length !== 6 && !resetRecovery.trim())}
              >
                Reset TOTP
              </AdminSecondaryButton>
            </form>
          </AdminPanel>
        </div>
      ) : null}

      {pendingAction ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
            onSubmit={runPendingAction}
          >
            <h2 className="text-lg font-semibold text-slate-900">Confirm with authenticator</h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter a fresh 6-digit code. Recovery codes cannot be used for this action.
            </p>
            <div className="mt-4">
              <TotpCodeInput
                id="totp-confirm-code"
                value={totpCode}
                onChange={setTotpCode}
                disabled={busy}
                autoFocus
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <AdminSecondaryButton
                type="button"
                onClick={() => {
                  setPendingAction(null);
                  setTotpCode('');
                }}
              >
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit" disabled={busy || totpCode.length !== 6}>
                {busy ? 'Verifying…' : 'Confirm'}
              </AdminPrimaryButton>
            </div>
          </form>
        </div>
      ) : null}
    </AdminPageShell>
  );
}
