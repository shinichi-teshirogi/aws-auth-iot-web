// src/Login.tsx
import React, { useEffect, useState } from 'react';
import { getCurrentSession, getCurrentUsername, signIn, signOut } from './lib/cognito';

export const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'signedOut' | 'signingIn' | 'signedIn'>('signedOut');
  const [hello, setHello] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    // 既存セッションがあればサインイン状態に
    getCurrentSession()
      .then((session) => {
        if (session?.isValid()) {
          setStatus('signedIn');
          setHello(getCurrentUsername() ?? '');
        }
      })
      .catch(() => void 0);
  }, []);

  const handleLogin: React.FormEventHandler = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('signingIn');
    try {
      const res = await signIn(username.trim(), password);
      setStatus('signedIn');
      setHello(res.username);
    } catch (err: any) {
      setStatus('signedOut');
      setError(err?.message ?? String(err));
    }
  };

  const handleLogout = () => {
    signOut();
    setStatus('signedOut');
    setHello('');
    setUsername('');
    setPassword('');
  };

  if (status === 'signedIn') {
    return (
      <div style={{ maxWidth: 420, margin: '48px auto', lineHeight: 1.6 }}>
        <h2>Signed in</h2>
        <p>Welcome, <b>{hello}</b></p>
        <button onClick={handleLogout}>Sign out</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 420, margin: '48px auto' }}>
      <h2 style={{ marginBottom: 12 }}>Sign in</h2>
      <form onSubmit={handleLogin}>
        <div style={{ display: 'grid', gap: 12 }}>
          <label>
            Username
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              style={{ width: '100%', padding: 8, marginTop: 4 }}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%', padding: 8, marginTop: 4 }}
            />
          </label>
          <button
            type="submit"
            disabled={status === 'signingIn' || !username || !password}
            style={{ padding: '8px 12px' }}
          >
            {status === 'signingIn' ? 'Signing in…' : 'Sign in'}
          </button>
          {error && <p style={{ color: 'crimson' }}>{error}</p>}
        </div>
      </form>
      <p style={{ marginTop: 16, color: '#555' }}>
        ユーザーは事前に admin-create-user / admin-set-user-password --permanent 済みを想定。
      </p>
    </div>
  );
};
