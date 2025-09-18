// src/lib/iot.ts
import { mqtt, io, iot } from 'aws-iot-device-sdk-v2';
import { getAwsCredentials, getIdentityId } from './identity';

console.log('[IOT_LIB] module loaded');

const REGION_ENV = (process.env.REACT_APP_COGNITO_REGION || '').trim();
const IOT_ENDPOINT_RAW = (process.env.REACT_APP_IOT_ENDPOINT || '').trim();

console.log('[IOT_LIB] env', { REGION_ENV, IOT_ENDPOINT_RAW });

/** abc-ats.iot.ap-northeast-1.amazonaws.com -> ap-northeast-1 */
function regionFromEndpoint(endpoint: string): string | null {
  const ep = endpoint.replace(/^\s+|\s+$/g, '').replace(/\.$/, '');
  const m = ep.match(/\.iot\.([a-z0-9-]+)\.amazonaws\.com(\.cn)?$/i);
  return m?.[1] ?? null;
}
/** ap-northeast-1:xxxxxxxx -> ap-northeast-1 */
function regionFromIdentityId(identityId: string): string | null {
  const m = identityId.match(/^([a-z0-9-]+):/i);
  return m?.[1] ?? null;
}

export type IotCtx = {
  identityId: string;
  connection: mqtt.MqttClientConnection;
  connect: () => Promise<{ identityId: string; connection: mqtt.MqttClientConnection }>;
  disconnect: () => Promise<void>;
};

export async function createIotConnection(): Promise<IotCtx> {
  console.log('[IOT_LIB] createIotConnection: entered');

  // 一時クレデンシャル & IdentityId を取得
  const [identityId, creds] = await Promise.all([getIdentityId(), getAwsCredentials()]);

  // 署名リージョンを決定（env > endpoint > identityId）
  const rFromEp = regionFromEndpoint(IOT_ENDPOINT_RAW);
  const rFromId = regionFromIdentityId(identityId);
  const regionForSigning = REGION_ENV || rFromEp || rFromId || '';

  console.log('[IOT_LIB] diag', {
    REGION_ENV,
    IOT_ENDPOINT_RAW,
    rFromEp,
    identityId,
    rFromId,
    regionForSigning,
    hasAkid: !!creds.accessKeyId,
    hasSecret: !!creds.secretAccessKey,
    hasToken: !!creds.sessionToken,
  });

  if (!IOT_ENDPOINT_RAW) throw new Error('IOT endpoint is empty');
  if (!regionForSigning) throw new Error('Region is missing');

  const clientBootstrap = new io.ClientBootstrap();

  // —— ここが今回のポイント：cfgBuilder を再宣言して使います ——
  const cfgBuilder = iot.AwsIotMqttConnectionConfigBuilder.new_builder_for_websocket();
  cfgBuilder.with_clean_session(true);
  cfgBuilder.with_client_id(identityId);        // ← ClientId は IdentityId（ポリシーと整合）
  cfgBuilder.with_endpoint(IOT_ENDPOINT_RAW);
  cfgBuilder.with_keep_alive_seconds(30);
  cfgBuilder.with_ping_timeout_ms(10_000);
  // SDK の版によっては存在する場合のみ呼ぶ
  if ((cfgBuilder as any).with_protocol_operation_timeout_ms) {
    (cfgBuilder as any).with_protocol_operation_timeout_ms(30_000);
  }

  console.log('[IOT_LIB] before with_credentials', { regionForSigning });
  cfgBuilder.with_credentials(
    regionForSigning,
    creds.accessKeyId,
    creds.secretAccessKey,
    creds.sessionToken
  );

  const config = cfgBuilder.build();
  const client = new mqtt.MqttClient(clientBootstrap);
  const connection = client.new_connection(config);

  async function connect() {
    console.log('[IOT_LIB] connect() call', { regionForSigning });
    await connection.connect();
    return { identityId, connection };
  }

  async function disconnect() {
    console.log('[IOT_LIB] disconnect() call');
    try { await connection.disconnect(); } catch {}
  }

  return { identityId, connection, connect, disconnect };
}
