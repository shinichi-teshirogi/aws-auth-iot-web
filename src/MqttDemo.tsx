// src/MqttDemo.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { mqtt } from 'aws-iot-device-sdk-v2';

type Dir = 'in' | 'out';
type Msg = { dir: Dir; topic: string; payload: string; ts: string };

type Props = {
  connection: mqtt.MqttClientConnection;
  identityId: string;
};

export const MqttDemo: React.FC<Props> = ({ connection, identityId }) => {
  const defaultTopic = useMemo(() => `users/${identityId}/test`, [identityId]);
  const [subTopic, setSubTopic] = useState(defaultTopic);
  const [pubTopic, setPubTopic] = useState(defaultTopic);
  const [pubBody, setPubBody] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const decoderRef = useRef(new TextDecoder('utf-8'));
  const encoderRef = useRef(new TextEncoder());

  useEffect(() => {
    setSubTopic(defaultTopic);
    setPubTopic(defaultTopic);
  }, [defaultTopic]);

  const pushMessage = (dir: Dir, topic: string, payload: string) => {
    const msg: Msg = { dir, topic, payload, ts: new Date().toISOString() };
    setMessages((prev: Msg[]) => [msg, ...prev].slice(0, 200));
  };

  const onMessage = (topic: string, payload: ArrayBuffer) => {
    const text = decoderRef.current.decode(new Uint8Array(payload));
    pushMessage('in', topic, text);
  };

  const handleSubscribe = async () => {
    if (!subTopic) return;
    if (subscribed) {
      try { await connection.unsubscribe(subTopic); } catch {}
      setSubscribed(false);
    }
    await connection.subscribe(subTopic, mqtt.QoS.AtLeastOnce, onMessage);
    setSubscribed(true);
  };

  const handleUnsubscribe = async () => {
    if (!subscribed) return;
    try { await connection.unsubscribe(subTopic); } finally {
      setSubscribed(false);
    }
  };

  const handlePublish = async () => {
    if (!pubTopic) return;
    const body =
      pubBody.trim() ||
      JSON.stringify({ from: identityId, hello: 'world', at: new Date().toISOString() });
    const bytes = encoderRef.current.encode(body);
    await connection.publish(pubTopic, bytes, mqtt.QoS.AtLeastOnce, false);
    pushMessage('out', pubTopic, body);
    setPubBody('');
  };

  useEffect(() => {
    return () => {
      if (subscribed) {
        connection.unsubscribe(subTopic).catch(() => {});
      }
    };
  }, [connection, subTopic, subscribed]);

  return (
    <div style={{ maxWidth: 720, margin: '24px auto', lineHeight: 1.6 }}>
      <h3>MQTT Pub/Sub</h3>

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr auto auto' }}>
        <label style={{ gridColumn: '1 / span 3' }}>
          <div>Subscribe Topic</div>
          <input
            value={subTopic}
            onChange={(e) => setSubTopic(e.target.value)}
            placeholder={`users/${identityId}/test`}
            style={{ width: '100%', padding: 8, marginTop: 4 }}
          />
        </label>
        <button onClick={handleSubscribe} disabled={!subTopic}>
          {subscribed ? 'Re-subscribe' : 'Subscribe'}
        </button>
        <button onClick={handleUnsubscribe} disabled={!subscribed}>
          Unsubscribe
        </button>
      </div>

      <div style={{ marginTop: 16, display: 'grid', gap: 12 }}>
        <label>
          <div>Publish Topic</div>
          <input
            value={pubTopic}
            onChange={(e) => setPubTopic(e.target.value)}
            placeholder={`users/${identityId}/test`}
            style={{ width: '100%', padding: 8, marginTop: 4 }}
          />
        </label>
        <label>
          <div>Payload (JSON or text)</div>
          <textarea
            rows={4}
            value={pubBody}
            onChange={(e) => setPubBody(e.target.value)}
            placeholder='{"from":"<IdentityId>","hello":"world"}'
            style={{ width: '100%', padding: 8, marginTop: 4, fontFamily: 'monospace' }}
          />
        </label>
        <div>
          <button onClick={handlePublish} disabled={!pubTopic}>Publish</button>
        </div>
      </div>

      <h4 style={{ marginTop: 24 }}>Messages</h4>
      <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 8, maxHeight: 320, overflow: 'auto' }}>
        {messages.length === 0 && <div style={{ color: '#777' }}>No messages yet.</div>}
        {messages.map((m, i) => (
          <div key={i} style={{ padding: '6px 4px', borderBottom: '1px dashed #eee' }}>
            <div style={{ fontSize: 12, color: '#666' }}>
              [{m.ts}] <b>{m.dir === 'in' ? '⬇︎ IN' : '⬆︎ OUT'}</b> topic: <code>{m.topic}</code>
            </div>
            <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{m.payload}</pre>
          </div>
        ))}
      </div>
    </div>
  );
};
