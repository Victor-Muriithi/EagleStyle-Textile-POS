import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, UserCheck, UserX, Shield, User, KeyRound, RefreshCw } from 'lucide-react';
import { getUsers, createUser, updateUser, deleteUser } from '../utils/api';

const ROLE_LABELS = {
  admin: { label: 'Admin', color: 'text-primary-600', bg: 'bg-primary-50', border: 'border-primary-200', Icon: Shield },
  cashier: { label: 'Cashier', color: 'text-neutral-600', bg: 'bg-neutral-100', border: 'border-neutral-200', Icon: User },
};

const emptyForm = { username: '', full_name: '', password: '', role: 'cashier' };

export default function HRView({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [deleteConfirm, setDeleteConfirm] = useState(null);

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditUser(null);
    setForm(emptyForm);
    setError('');
    setShowModal(true);
  };

  const openEdit = (user) => {
    setEditUser(user);
    setForm({
      username: user.username,
      full_name: user.full_name || '',
      password: '',
      role: user.role,
    });
    setError('');
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.username.trim()) { setError('Username is required'); return; }
    if (!editUser && !form.password.trim()) { setError('Password is required for new users'); return; }
    setSaving(true);
    setError('');
    try {
      if (editUser) {
        const payload = {
          full_name: form.full_name,
          role: form.role,
        };
        if (form.password.trim()) payload.password = form.password.trim();
        const updated = await updateUser(editUser.id, payload);
        setUsers(prev => prev.map(u => u.id === editUser.id ? updated : u));
      } else {
        const created = await createUser({
          username: form.username.trim().toLowerCase(),
          full_name: form.full_name,
          password: form.password,
          role: form.role,
        });
        setUsers(prev => [...prev, created]);
      }
      setShowModal(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      const updated = await updateUser(user.id, { is_active: !user.is_active });
      setUsers(prev => prev.map(u => u.id === user.id ? updated : u));
    } catch (err) {
      console.error('Failed to update user:', err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteUser(id);
      setUsers(prev => prev.filter(u => u.id !== id));
      setDeleteConfirm(null);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete user');
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Stats strip */}
      <div className="flex-shrink-0 grid grid-cols-3 gap-3 px-6 py-4 bg-white border-b border-neutral-200">
        <StatCard label="Total Employees" value={users.length} color="text-primary-600" />
        <StatCard label="Active" value={users.filter(u => u.is_active).length} color="text-secondary-500" />
        <StatCard label="Inactive" value={users.filter(u => !u.is_active).length} color="text-neutral-400" />
      </div>

      {/* Toolbar */}
      <div className="flex-shrink-0 px-6 py-3 bg-white border-b border-neutral-100 flex items-center justify-between">
        <p className="text-sm text-neutral-500">Manage employee accounts and system access.</p>
        <div className="flex gap-2">
          <button
            onClick={loadUsers}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 bg-neutral-100 hover:bg-neutral-200 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 transition-all shadow-btn-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Employee
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin w-8 h-8 border-2 border-primary-600 border-t-transparent rounded-full" />
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-neutral-400">
            <User className="w-12 h-12 mb-3 opacity-30" />
            <p className="font-medium">No employees found</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 border-b border-neutral-200 sticky top-0 z-10">
              <tr>
                <th className="text-left px-6 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Employee</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Username</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Role</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Joined</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {users.map(u => {
                const roleMeta = ROLE_LABELS[u.role] || ROLE_LABELS.cashier;
                const RoleIcon = roleMeta.Icon;
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className={`transition-colors ${u.is_active ? 'bg-white hover:bg-neutral-50' : 'bg-neutral-50 opacity-60'}`}>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${roleMeta.bg} ${roleMeta.color}`}>
                          {(u.full_name || u.username).charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-neutral-800">
                            {u.full_name || '—'}
                            {isSelf && <span className="ml-1.5 text-xs text-primary-500 font-normal">(you)</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-neutral-500">{u.username}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${roleMeta.bg} ${roleMeta.color} ${roleMeta.border}`}>
                        <RoleIcon className="w-3 h-3" />
                        {roleMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-secondary-500/10 text-secondary-500">
                          <UserCheck className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-neutral-200 text-neutral-500">
                          <UserX className="w-3 h-3" /> Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-400">
                      {new Date(u.created_at).toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-primary-600 hover:bg-primary-50 transition-all"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(u)}
                          disabled={isSelf}
                          className={`p-1.5 rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
                            u.is_active
                              ? 'text-neutral-400 hover:text-warning-500 hover:bg-warning-500/10'
                              : 'text-neutral-400 hover:text-secondary-500 hover:bg-secondary-500/10'
                          }`}
                          title={u.is_active ? 'Deactivate' : 'Activate'}
                        >
                          {u.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(u)}
                          disabled={isSelf}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-danger-500 hover:bg-danger-500/10 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
              <h2 className="font-heading font-bold text-lg text-neutral-800">
                {editUser ? 'Edit Employee' : 'Add Employee'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {!editUser && (
                <Field label="Username *">
                  <input
                    type="text"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="input-field"
                    placeholder="e.g. john.doe"
                    autoFocus
                  />
                </Field>
              )}
              {editUser && (
                <div className="px-3 py-2 bg-neutral-50 rounded-lg border border-neutral-200 text-xs text-neutral-500">
                  Username: <span className="font-mono font-semibold text-neutral-700">{editUser.username}</span>
                  <span className="ml-2 text-neutral-400">(cannot be changed)</span>
                </div>
              )}
              <Field label="Full Name">
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="input-field"
                  placeholder="e.g. John Doe"
                  autoFocus={!!editUser}
                />
              </Field>
              <Field label={editUser ? 'New Password (leave blank to keep)' : 'Password *'}>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="input-field pl-9"
                    placeholder={editUser ? 'Leave blank to keep current' : 'Min 6 characters'}
                  />
                </div>
              </Field>
              <Field label="Role">
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(ROLE_LABELS).map(([role, meta]) => {
                    const RoleIcon = meta.Icon;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setForm({ ...form, role })}
                        className={`flex items-center gap-2 py-2.5 px-3 rounded-xl border-2 text-xs font-semibold transition-all ${
                          form.role === role
                            ? `${meta.border} ${meta.bg} ${meta.color}`
                            : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                        }`}
                      >
                        <RoleIcon className="w-4 h-4" />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </Field>

              {error && (
                <div className="p-3 bg-danger-500/10 text-danger-500 text-sm rounded-lg">{error}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowModal(false)} className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all">
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 py-2.5 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 disabled:opacity-60 transition-all shadow-btn-primary"
                >
                  {saving ? 'Saving...' : editUser ? 'Save Changes' : 'Add Employee'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-danger-500/10 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-danger-500" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-neutral-800">Delete Employee</h3>
                <p className="text-sm text-neutral-500 mt-0.5">This cannot be undone.</p>
              </div>
            </div>
            <p className="text-sm text-neutral-600 mb-5">
              Are you sure you want to delete <span className="font-semibold">{deleteConfirm.full_name || deleteConfirm.username}</span>?
            </p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-all">
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirm.id)}
                className="flex-1 py-2.5 bg-danger-500 text-white font-semibold rounded-xl hover:bg-danger-600 transition-all"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div className="bg-neutral-50 rounded-xl p-3 border border-neutral-200">
      <p className="text-xs text-neutral-500 mb-1">{label}</p>
      <p className={`text-lg font-bold font-heading ${color}`}>{value}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs font-semibold text-neutral-600 mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}
