import React, { useState, useEffect } from 'react';
import { X, Camera, Save, Loader2 } from 'lucide-react';
import { User } from '../types';
import { updateUserProfile, isUsernameAvailable } from '../services/data/dataService';

interface EditProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
    user: User;
    onUpdate: (updatedUser: User) => void;
}

const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose, user, onUpdate }) => {
    const [displayName, setDisplayName] = useState(user.displayName || '');
    const [username, setUsername] = useState(user.username || '');
    const [bio, setBio] = useState(user.bio || '');
    const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setDisplayName(user.displayName || '');
            setUsername(user.username || '');
            setBio(user.bio || '');
            setAvatarUrl(user.avatarUrl || '');
            setError(null);
        }
    }, [isOpen, user]);

    if (!isOpen) return null;

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setError(null);

        // Basic Sanitization Function
        const sanitize = (str: string) => {
            return str.trim().replace(/<[^>]*>?/gm, ''); // Trim and strip HTML tags
        };

        const cleanDisplayName = sanitize(displayName);
        const cleanUsername = sanitize(username).toLowerCase().replace(/\s+/g, '_');
        const cleanBio = sanitize(bio);
        const cleanAvatarUrl = avatarUrl.trim();

        // Validation
        if (!cleanDisplayName) {
            setError('Display name is required');
            setIsSaving(false);
            return;
        }

        if (!cleanUsername) {
            setError('Username is required');
            setIsSaving(false);
            return;
        }

        // Username format check (alphanumeric and underscores only)
        if (!/^[a-zA-Z0-9_]+$/.test(cleanUsername)) {
            setError('Username can only contain letters, numbers, and underscores');
            setIsSaving(false);
            return;
        }

        // Length checks
        if (cleanUsername.length < 3) {
            setError('Username must be at least 3 characters');
            setIsSaving(false);
            return;
        }

        if (cleanUsername.length > 20) {
            setError('Username must be less than 20 characters');
            setIsSaving(false);
            return;
        }

        // Avatar URL validation if provided
        if (cleanAvatarUrl && !/^https?:\/\/.+/.test(cleanAvatarUrl)) {
            setError('Please enter a valid URL (starting with http:// or https://)');
            setIsSaving(false);
            return;
        }

        // Check availability if username changed
        if (cleanUsername !== user.username) {
            const available = await isUsernameAvailable(cleanUsername);
            if (!available) {
                setError('This username is already taken or reserved');
                setIsSaving(false);
                return;
            }
        }

        try {
            const updatedData: Partial<User> = {
                displayName: cleanDisplayName,
                username: cleanUsername,
                bio: cleanBio,
                avatarUrl: cleanAvatarUrl || null
            };

            await updateUserProfile(user.id, updatedData);
            onUpdate({ ...user, ...updatedData });
            onClose();
        } catch (err: any) {
            console.error(err);
            setError(err.message || 'Failed to update profile');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
            <div className="relative w-full max-w-lg bg-slate-900/90 border border-white/10 rounded-3xl overflow-hidden shadow-2xl animate-scale-in">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-white/5 bg-white/5">
                    <h2 className="text-xl font-black text-white tracking-tight">Edit Profile</h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSave} className="p-8 space-y-6">
                    {/* Avatar Preview & URL */}
                    <div className="flex flex-col items-center gap-4">
                        <div className="relative group">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 p-1">
                                <div className="w-full h-full rounded-full bg-slate-950 overflow-hidden ring-4 ring-slate-900">
                                    {avatarUrl ? (
                                        <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-slate-800">
                                            <Camera className="w-8 h-8 text-slate-500" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="w-full space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Avatar URL</label>
                            <input
                                type="url"
                                value={avatarUrl}
                                onChange={(e) => setAvatarUrl(e.target.value)}
                                placeholder="https://example.com/photo.jpg"
                                className="w-full bg-slate-800/50 border border-white/5 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-slate-600"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Display Name */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Display Name</label>
                            <input
                                type="text"
                                required
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                placeholder="Your Name"
                                className="w-full bg-slate-800/50 border border-white/5 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-slate-600"
                            />
                        </div>

                        {/* Username */}
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Username</label>
                            <div className="relative">
                                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm">@</span>
                                <input
                                    type="text"
                                    required
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    placeholder="username"
                                    className="w-full bg-slate-800/50 border border-white/5 rounded-xl pl-9 pr-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-slate-600"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Bio */}
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-1">Bio</label>
                        <textarea
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder="Tell the world about yourself..."
                            rows={3}
                            className="w-full bg-slate-800/50 border border-white/5 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-slate-600 resize-none"
                        />
                    </div>

                    {error && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium">
                            {error}
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-bold transition-all border border-white/5"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-[2] px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-sm font-black transition-all hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save className="w-4 h-4" />
                                    Save Changes
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditProfileModal;
