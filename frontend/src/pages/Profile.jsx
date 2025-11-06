import { useEffect, useMemo, useState } from 'react';
import { getProfile, updateProfile, uploadAvatar } from '../lib/api';
import { User, Mail, Calendar, Award, Settings } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';

const Profile = () => {
  const [profile, setProfile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [avatarUploading, setAvatarUploading] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getProfile();
        if (mounted) setProfile(data);
      } catch (e) {
        setError(e.message || 'Failed to load profile');
      }
    })();
    return () => { mounted = false; };
  }, []);

  const backendOrigin = useMemo(() => {
    const base = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api';
    try { return new URL(base).origin; } catch { return 'http://127.0.0.1:8000'; }
  }, []);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const stats = useMemo(() => {
    const p = profile || {};
    return [
      {
        label: 'Study Streak',
        value: `${p.streak ?? 0} days`,
        icon: Award,
        color: 'text-orange-400',
        bgColor: 'bg-orange-500/20'
      },
      {
        label: 'Total Hours',
        value: `${p.totalStudyHours ?? 0}h`,
        icon: Calendar,
        color: 'text-cyan-400',
        bgColor: 'bg-cyan-500/20'
      },
      {
        label: 'Deep Reasoning',
        value: `${p.deepReasoningUsed ?? 0}/${p.deepReasoningLimit ?? 15}`,
        icon: Settings,
        color: 'text-purple-400',
        bgColor: 'bg-purple-500/20'
      }
    ];
  }, [profile]);

  const onChangeField = (key, value) => {
    setProfile(prev => ({ ...prev, [key]: value }));
  };

  const onChangePref = (key, value) => {
    setProfile(prev => ({ ...prev, preferences: { ...prev.preferences, [key]: value } }));
  };

  const onSave = async () => {
    if (!profile) return;
    setError('');
    setSuccess('');
    // Basic validation
    if (!profile.name?.trim()) {
      setError('Name is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email || '')) {
      setError('A valid email is required');
      return;
    }
    const pd = Number(profile?.preferences?.pomodoro_duration ?? 25);
    const bd = Number(profile?.preferences?.break_duration ?? 5);
    if (pd < 1 || pd > 180) { setError('Pomodoro duration must be between 1 and 180'); return; }
    if (bd < 1 || bd > 60) { setError('Break duration must be between 1 and 60'); return; }
    try {
      setSaving(true);
      const saved = await updateProfile(profile);
      setProfile(saved);
      setSuccess('Profile saved');
    } catch (e) {
      setError(e.message || 'Failed to save profile');
    } finally {
      setSaving(false);
      setTimeout(() => setSuccess(''), 2000);
    }
  };

  const onAvatarPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    try {
      setAvatarUploading(true);
      const res = await uploadAvatar(file);
      setProfile(prev => ({ ...prev, avatar_url: res.avatar_url }));
      setSuccess('Avatar updated');
    } catch (e) {
      setError(e.message || 'Failed to upload avatar');
    } finally {
      setAvatarUploading(false);
      setTimeout(() => setSuccess(''), 2000);
    }
  };

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-1">Profile</h1>
        <p className="text-white/60">Manage your account and preferences</p>
      </div>

      {/* Feedback */}
      {(error || success) && (
        <div className={`p-3 rounded-md border ${error ? 'border-red-500/30 bg-red-500/10 text-red-200' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'}`}>
          {error || success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <Card className="lg:col-span-1 bg-[#111113]/50 backdrop-blur-xl border-white/10">
          <CardContent className="p-6">
            <div className="text-center space-y-4">
              {/* Avatar */}
              <label className="cursor-pointer mx-auto w-32 h-32 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-full flex items-center justify-center border-4 border-cyan-500/20 overflow-hidden">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url.startsWith('http') ? profile.avatar_url : `${backendOrigin}${profile.avatar_url}`} alt="avatar" className="w-full h-full object-cover" />
                ) : (
                  <User size={64} className="text-cyan-400" />
                )}
                <input type="file" accept="image/*" className="hidden" onChange={onAvatarPick} />
              </label>

              {/* Name */}
              <div>
                <h2 className="text-2xl font-bold text-white">{profile?.name || '...'}</h2>
                <p className="text-white/60 text-sm mt-1">{profile?.email || ''}</p>
              </div>

              {/* Birthday */}
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center justify-center gap-2 text-white/60">
                  <Calendar size={16} />
                  <span className="text-sm">Birthday: {profile?.birthday ? formatDate(profile.birthday) : '—'}</span>
                </div>
              </div>

              {/* Edit Button */}
              <Button onClick={onSave} disabled={saving || !profile} className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white disabled:opacity-60">
                {saving ? 'Saving…' : 'Save Profile'}
              </Button>
              {avatarUploading && <p className="text-xs text-white/50">Uploading avatar…</p>}
            </div>
          </CardContent>
        </Card>

        {/* Stats and Settings */}
        <div className="lg:col-span-2 space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {stats.map((stat, index) => (
              <Card key={index} className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-white/60 text-sm mb-2">{stat.label}</p>
                      <p className="text-2xl font-bold text-white">{stat.value}</p>
                    </div>
                    <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                      <stat.icon className={stat.color} size={24} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Account Information */}
          <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <User size={20} className="text-cyan-400" />
                Account Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-white/60">
                    Full Name
                  </Label>
                  <Input id="name" value={profile?.name || ''} onChange={(e)=>onChangeField('name', e.target.value)} className="bg-white/5 border-white/10 text-white" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-white/60">
                    Email Address
                  </Label>
                  <Input id="email" type="email" value={profile?.email || ''} onChange={(e)=>onChangeField('email', e.target.value)} className="bg-white/5 border-white/10 text-white" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="birthday" className="text-white/60">
                  Birthday
                </Label>
                <Input id="birthday" type="date" value={profile?.birthday || ''} onChange={(e)=>onChangeField('birthday', e.target.value)} className="bg-white/5 border-white/10 text-white" />
              </div>
            </CardContent>
          </Card>

          {/* Preferences */}
          <Card className="bg-[#111113]/50 backdrop-blur-xl border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Settings size={20} className="text-cyan-400" />
                Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
                  <div>
                    <h4 className="text-white font-medium">Pomodoro Duration</h4>
                    <p className="text-sm text-white/60 mt-1">Default focus session length</p>
                  </div>
                  <Input type="number" value={profile?.preferences?.pomodoro_duration ?? 25} onChange={(e)=>onChangePref('pomodoro_duration', Number(e.target.value))} className="w-20 bg-white/5 border-white/10 text-white" />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
                  <div>
                    <h4 className="text-white font-medium">Break Duration</h4>
                    <p className="text-sm text-white/60 mt-1">Default break length</p>
                  </div>
                  <Input type="number" value={profile?.preferences?.break_duration ?? 5} onChange={(e)=>onChangePref('break_duration', Number(e.target.value))} className="w-20 bg-white/5 border-white/10 text-white" />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
                  <div>
                    <h4 className="text-white font-medium">Email Notifications</h4>
                    <p className="text-sm text-white/60 mt-1">Receive reminders and updates</p>
                  </div>
                  <button onClick={()=>onChangePref('email_notifications', !profile?.preferences?.email_notifications)} className={`relative inline-flex h-6 w-11 items-center rounded-full ${profile?.preferences?.email_notifications ? 'bg-cyan-500' : 'bg-white/20'}`}>
                    <span className={`${profile?.preferences?.email_notifications ? 'translate-x-6' : 'translate-x-1'} inline-block h-4 w-4 transform rounded-full bg-white transition`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
                  <div>
                    <h4 className="text-white font-medium">Dark Mode</h4>
                    <p className="text-sm text-white/60 mt-1">Use dark theme</p>
                  </div>
                  <button onClick={()=>onChangePref('dark_mode', !profile?.preferences?.dark_mode)} className={`relative inline-flex h-6 w-11 items-center rounded-full ${profile?.preferences?.dark_mode ? 'bg-cyan-500' : 'bg-white/20'}`}>
                    <span className={`${profile?.preferences?.dark_mode ? 'translate-x-6' : 'translate-x-1'} inline-block h-4 w-4 transform rounded-full bg-white transition`} />
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Save Button at bottom */}
          <div className="flex justify-end">
            <Button onClick={onSave} disabled={saving || !profile} className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white disabled:opacity-60 px-8">
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
