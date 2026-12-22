'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSession } from 'next-auth/react';
import DataTable from '@/app/components/admin/DataTable';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import { logger } from '@/app/lib/logger';
import {
  AdminActionButton,
  AdminDeleteButton,
  AdminEditButton,
  AdminBadge,
  AdminFab,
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

interface User {
  id: string;
  email: string;
  role: 'admin' | 'editor';
  full_name: string | null;
  created_at: string;
  last_sign_in: string | null;
}

export default function UsersManagement() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'editor' as 'admin' | 'editor',
    fullName: ''
  });
  const [sendingResetForId, setSendingResetForId] = useState<string | null>(null);

  useEffect(() => {
    const guard = async () => {
      const session = await getSession();
      if (!session?.user || session.user.isBot || session.user.role !== 'admin') {
        router.replace('/admin');
        return;
      }
      fetchUsers();
    };
    guard();
  }, [router]);

  async function fetchUsers() {
    try {
      const response = await fetch('/api/admin-users');
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to fetch users');
      }
      setUsers(payload.data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        const response = await fetch('/api/admin-users', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingUser.id,
            role: formData.role,
            fullName: formData.fullName || null,
            password: formData.password || undefined,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to update user');
      } else {
        const response = await fetch('/api/admin-users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formData.email,
            password: formData.password,
            role: formData.role,
            fullName: formData.fullName || null,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to create user');
      }
      await fetchUsers();
      handleCancel();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      password: '',
      role: user.role,
      fullName: user.full_name || ''
    });
    setShowForm(true);
  };
  
  const handleCancel = () => {
    setEditingUser(null);
    setShowForm(false);
    setFormData({ email: '', password: '', role: 'editor', fullName: '' });
  };

  async function handleDeleteUser(id: string) {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;

    try {
      const response = await fetch(`/api/admin-users?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to delete user');
      await fetchUsers();
    } catch (err: any) {
      setError(`Failed to delete user: ${err.message}`);
    }
  }

  async function handleSendResetLink(user: User) {
    try {
      setSendingResetForId(user.id);
      setNotice(null);
      setError(null);
      const response = await fetch('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to send reset link');
      }
      setNotice(`Reset link sent to ${user.email}`);
    } catch (err: any) {
      setError(`Failed to send reset link: ${err.message}`);
    } finally {
      setSendingResetForId(null);
    }
  }

  if (loading) {
    return <AdminTablePageSkeleton />;
  }

  return (
    <AdminPageShell>
      <div className={showForm ? undefined : 'max-lg:pb-20'}>
      <AdminPageHeader
        title="Users Management"
        description="Manage admin users and their permissions"
        actions={
          !showForm ? (
            <AdminPrimaryButton onClick={() => setShowForm(true)} className="max-lg:!hidden">
              Add New User
            </AdminPrimaryButton>
          ) : undefined
        }
      />

      <AdminFab label="Add user" hidden={showForm} onClick={() => setShowForm(true)} />

      {error && (
        <div className="mb-8 p-6 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          <strong className="font-bold">Error:</strong>
          <span className="ml-2">{error}</span>
        </div>
      )}
      {notice && (
        <div className="mb-8 p-6 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg">
          <strong className="font-bold">Notice:</strong>
          <span className="ml-2">{notice}</span>
        </div>
      )}

      {showForm ? (
        <AdminPanel title={editingUser ? 'Edit User' : 'Add New User'}>
          <form onSubmit={handleSave} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                id="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={adminFieldClass}
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <input
                type="password"
                id="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className={adminFieldClass}
                required={!editingUser}
                minLength={8}
                placeholder={editingUser ? 'Leave blank to keep current password' : ''}
              />
            </div>
            <div>
              <label htmlFor="full_name" className="block text-sm font-medium text-gray-700 mb-2">Full Name (optional)</label>
              <input
                type="text"
                id="full_name"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className={adminFieldClass}
              />
            </div>
            <div>
              <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-2">Role</label>
              <Select
                value={formData.role}
                onValueChange={(value) =>
                  setFormData({ ...formData, role: value as User['role'] })
                }
              >
                <SelectTrigger id="role" className={adminFieldClass}>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="editor">Editor</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-6">
              <AdminSecondaryButton type="button" onClick={handleCancel}>
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit">
                {editingUser ? 'Save Changes' : 'Create User'}
              </AdminPrimaryButton>
            </div>
          </form>
        </AdminPanel>
      ) : (
        <div>
          <DataTable
          data={users}
          columns={[
            {
              key: 'email',
              label: 'User',
              sortable: true,
              render: (user: User) => (
                <div>
                  <div className="font-medium text-gray-900">{user.email}</div>
                  {user.full_name && (
                    <div className="text-sm text-gray-500">{user.full_name}</div>
                  )}
                </div>
              )
            },
            {
              key: 'role',
              label: 'Role',
              sortable: true,
              width: '1%',
              cellClassName: 'whitespace-nowrap',
              render: (user: User) => (
                <AdminBadge tone={user.role === 'admin' ? 'purple' : 'sky'}>{user.role}</AdminBadge>
              )
            },
            {
              key: 'created_at',
              label: 'Created',
              sortable: true,
              render: (user: User) => (
                <div className="text-sm text-gray-500">
                  {new Date(user.created_at).toLocaleDateString('en-GB')}
                  <div className="text-xs text-gray-400">
                    {new Date(user.created_at).toLocaleTimeString('en-GB')}
                  </div>
                </div>
              )
            },
            {
              key: 'last_sign_in',
              label: 'Last Sign In',
              sortable: true,
              render: (user: User) => (
                <div className="text-sm text-gray-500">
                  {user.last_sign_in ? new Date(user.last_sign_in).toLocaleDateString('en-GB') : 'Never'}
                  {user.last_sign_in && (
                    <div className="text-xs text-gray-400">
                      {new Date(user.last_sign_in).toLocaleTimeString('en-GB')}
                    </div>
                  )}
                </div>
              )
            }
          ]}
          filters={[
            {
              key: 'role',
              label: 'Role',
              type: 'select',
              options: [
                { value: 'admin', label: 'Admin' },
                { value: 'editor', label: 'Editor' }
              ]
            }
          ]}
          searchable={true}
          searchPlaceholder="Search by email or name..."
          pageSize={25}
          loading={loading}
          emptyMessage="No users found. Click 'Add New User' to get started."
          actions={(user) => (
            <>
              <AdminEditButton onClick={() => handleEdit(user)} />
              <AdminDeleteButton onClick={() => handleDeleteUser(user.id)} />
              <AdminActionButton
                tone="neutral"
                disabled={sendingResetForId === user.id}
                onClick={() => handleSendResetLink(user)}
              >
                {sendingResetForId === user.id ? 'Sending...' : 'Reset link'}
              </AdminActionButton>
            </>
          )}
          onRowClick={(user) => handleEdit(user)}
        />
        </div>
      )}
      </div>
    </AdminPageShell>
  );
} 