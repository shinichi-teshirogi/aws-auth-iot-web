// src/IotConnect5.tsx
import React, { useState } from 'react';
import { createIot5Client, type Iot5Ctx } from './lib/iot5';
import { MqttDemo5 } from './MqttDemo5';

export const IotConnect5: React.FC = () => {
  const [status, setStatus] = useState<'idle'|'connecting'|'connected'|'error'>('idle');
  const [identityId, setIdentityId] = useState('');
  const [err, setErr] = useState('');
  const [ctx, setCtx] = useState<Iot5Ctx | null>(null);

  const handleConnect = async () => {
    setErr(''); setStatus('connecting');
    try {
      const c = await createIot5Client();
      await c.start();               // MQTT5 は start/stop
      setCtx(c);
      setIdentityId(c.identityId);
      setStatus('connected');
    } catch (e: any) {
      setStatus('error');
      setErr(e?.message ?? String(e));
    }
  };

  const handleDisconnect = async () => {
    try { await ctx?.stop(); } finally {
      setCtx(null); setIdentityId(''); setStatus('idle');
    }
  };

  return (
    <div style={{ maxWidth: 760, margin: '32px auto', lineHeight: 1.6 }}>
      <h2>AWS IoT Core: MQTT5 接続 → Pub/Sub</h2>
      <div style={{ margin: '12px 0' }}>
        <button onClick={handleConnect} disabled={status==='connecting' || status==='connected'}>
          {status==='connecting' ? 'Connecting…' : 'Connect (MQTT5)'}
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

      {status==='connected' && ctx && (
        <>
          <hr style={{ margin: '24px 0' }} />
          <MqttDemo5 client={ctx.client} identityId={ctx.identityId} />
        </>
      )}
    </div>
  );
};
