'use client';

import { useState, useEffect, ReactNode } from 'react';
import { loginForm } from '@/lib/api';

interface Props {
  requiredRole: 'chef' | 'owner';
  children: ReactNode;
}

export function LoginGate({ requiredRole, children }: Props) {
  const [authed,   setAuthed]   = useState(false);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('qr_token');
    const role  = localStorage.getItem('qr_role');
    if (token && (role === requiredRole || role === 'owner')) {
      setAuthed(true);
    }
    setChecking(false);
  }, [requiredRole]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await loginForm(username, password);
      // owner can access both; chef can only access kitchen
      if (requiredRole === 'chef' && data.role !== 'chef' && data.role !== 'owner') {
        setError('Access denied. Chef or Owner login required.');
        return;
      }
      if (requiredRole === 'owner' && data.role !== 'owner') {
        setError('Access denied. Owner login required.');
        return;
      }
      localStorage.setItem('qr_token', data.access_token);
      localStorage.setItem('qr_role',  data.role);
      setAuthed(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('qr_token');
    localStorage.removeItem('qr_role');
    setAuthed(false);
    setUsername('');
    setPassword('');
  }

  if (checking) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!authed) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-4xl mb-3">{requiredRole === 'owner' ? '👑' : '👨‍🍳'}</div>
          <h1 className="text-2xl font-bold text-white">
            {requiredRole === 'owner' ? 'Owner Dashboard' : 'Kitchen Dashboard'}
          </h1>
          <p className="text-gray-400 mt-1 text-sm">Sign in to continue</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full bg-gray-800 text-white rounded-xl px-4 py-3 border border-gray-700 focus:border-orange-500 focus:outline-none"
              placeholder={requiredRole === 'owner' ? 'owner' : 'chef1'}
              required
            />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-gray-800 text-white rounded-xl px-4 py-3 border border-gray-700 focus:border-orange-500 focus:outline-none"
              placeholder="••••••••"
              required
            />
          </div>

          {error && (
            <div className="bg-red-900/40 border border-red-700 rounded-xl px-4 py-3 text-red-300 text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold rounded-xl py-3 transition-colors"
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-gray-600 text-xs mt-6">
          Restricted access — authorised staff only
        </p>
      </div>
    </div>
  );

  return (
    <div>
      {/* logout button injected at top-right */}
      <button
        onClick={handleLogout}
        className="fixed top-4 right-4 z-50 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs px-3 py-1.5 rounded-lg transition-colors"
      >
        Sign out
      </button>
      {children}
    </div>
  );
}
