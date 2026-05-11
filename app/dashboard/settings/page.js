'use client';
import { useState } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { authAPI } from '../../../lib/api';
import toast from 'react-hot-toast';
import { User, Lock } from 'lucide-react';


export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState({ name: user?.name || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authAPI.updateProfile({ name: profile.name });
      updateUser(res.data.user);
      toast.success('Profile updated.');
    } catch {
      toast.error('Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) {
      toast.error('New passwords do not match.');
      return;
    }
    if (pw.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    setSavingPw(true);
    try {
      await authAPI.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed.');
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-3xl font-black premium-text">Settings</h1>
      </div>

      {/* Profile */}
      <div className="bg-erp-panel card p-6">
        <div className="flex items-center gap-3 mb-6 pb-5 border-b border-slate-200">
          <div className="w-9 h-9 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center">
            <User size={17} className="text-slate-700" />
          </div>
          <h2 className="font-semibold text-slate-800">Profile</h2>
        </div>
        <form onSubmit={saveProfile} className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input
              type="text" value={profile.name}
              onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              className="input-base bg-erp-panel border border-slate-300" required
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" value={user?.email || ''} disabled className="input-base opacity-50 cursor-not-allowed bg-erp-panel border border-slate-300" />
            <p className="text-xs text-slate-500 mt-1 ">Email cannot be changed</p>
          </div>
          <button type="submit" disabled={savingProfile} className="btn-primary text-sm">
            {savingProfile ? 'Saving…' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Change password */}
      <div className="bg-erp-panel  card p-6">
        <div className="flex items-center gap-3 mb-6 pb-5 border-b border-slate-200">
          <div className="w-9 h-9 bg-slate-100 border border-slate-300 rounded-xl flex items-center justify-center">
            <Lock size={17} className="text-slate-600" />
          </div>
          <h2 className="font-semibold text-slate-800">Change Password</h2>
        </div>
        <form onSubmit={changePassword} className="space-y-4">
          <div>
            <label className="label">Current Password</label>
            <input type="password" value={pw.currentPassword} onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))} required className="input-base bg-erp-panel border border-slate-300" placeholder="••••••••" />
          </div>
          <div>
            <label className="label">New Password</label>
            <input type="password" value={pw.newPassword} onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))} required className="input-base bg-erp-panel border border-slate-300" placeholder="Min. 6 characters" />
          </div>
          <div>
            <label className="label">Confirm New Password</label>
            <input type="password" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} required className="input-base bg-erp-panel border border-slate-300" placeholder="Repeat new password" />
          </div>
          <button type="submit" disabled={savingPw} className="btn-primary text-sm">
            {savingPw ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Account info */}
      <div className="card p-5 text-xs text-slate-500 space-y-1">
        <p>Account ID: <span className="font-mono">{user?._id}</span></p>
        <p>Member since: {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</p>
      </div>
    </div>
  );
}
