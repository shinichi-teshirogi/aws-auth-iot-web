// src/IotConnect.tsx
import React, { useState } from 'react';
import { createIotConnection, type IotCtx } from './lib/iot';
import { MqttDemo } from './MqttDemo';

export const IotConnect: React.FC = () => {
  const [status, setStatus] = useState<'idle'|'connecting'|'connected'|'error'>('idle');
  const [identityId, setIdentityId] = useState<string>('');
  const [err, setErr] = useState<string>('');
  const [ctx, setCtx] = useState<IotCtx | null>(null);

  const handleConnect = async () => {
    setErr('');
    setStatus('connecting');
    try {
      const c = await createIotConnection();
      await c.connect();
      setCtx(c);
      setIdentityId(c.identityId);
      setStatus('connected');
    } catch (e: any) {
      setStatus('error');
      setErr(e?.message ?? String(e));
    }
  };

  const handleDisconnect = async () => {
    try { await ctx?.disconnect(); } finally {
      setCtx(null);
      setIdentityId('');
      setStatus('idle');
    }
  };

  return (
    <div style={{ maxWidth: 760, margin: '32px auto', lineHeight: 1.6 }}>
      <h2>AWS IoT Core: 接続 → Pub/Sub テスト</h2>

      <div style={{ margin: '12px 0' }}>
        <button onClick={handleConnect} disabled={status==='connecting' || status==='connected'}>
          {status==='connecting' ? 'Connecting…' : 'Connect'}
        </button>
        <button onClick={handleDisconnect} disabled={status!=='connected'} style={{ marginLeft: 8 }}>
          Disconnect
        </button>
      </div>

      <div>
        <b>Status:</b> {status}
        {identityId && <div><b>IdentityId:</b> <code>{identityId}</code></div>}
        {err && <div style={{ color: 'crimson', whiteSpace: 'pre-wrap' }}>{err}</div>}
      </div>

      {/* ← ここがポイント：connected の時だけ Pub/Sub UI を表示 */}
      {status === 'connected' && ctx && (
        <>
          <hr style={{ margin: '24px 0' }} />
          <MqttDemo connection={ctx.connection} identityId={ctx.identityId} />
        </>
      )}
    </div>
  );
};
