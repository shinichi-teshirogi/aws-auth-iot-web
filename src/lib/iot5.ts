// src/lib/iot5.ts
import { iot, mqtt5, auth } from 'aws-iot-device-sdk-v2';
import { getIdentityId, getAwsCredentials } from './identity';

const REGION_ENV = (process.env.REACT_APP_COGNITO_REGION || '').trim();
const ENDPOINT_ENV = (process.env.REACT_APP_IOT_ENDPOINT || '').trim();

function normalizeHost(endpoint: string): string {
  return endpoint.replace(/^wss:\/\//, '')
                 .replace(/^https:\/\//, '')
                 .replace(/^mqtts:\/\//, '')
                 .trim()
                 .replace(/\.$/, '');
}
function regionFromEndpoint(endpoint: string): string | null {
  const m = endpoint.match(/\.iot\.([a-z0-9-]+)\.amazonaws\.com(\.cn)?$/i);
  return m?.[1] ?? null;
}
function regionFromIdentityId(identityId: string): string | null {
  const m = identityId.match(/^([a-z0-9-]+):/i);
  return m?.[1] ?? null;
}

export type Iot5Ctx = {
  identityId: string;
  client: mqtt5.Mqtt5Client;
  start: () => Promise<void>;
  stop: () => Promise<void>;
};

export async function createIot5Client(): Promise<Iot5Ctx> {
  const endpoint = normalizeHost(ENDPOINT_ENV);
  if (!endpoint) throw new Error('IOT endpoint is empty (.env REACT_APP_IOT_ENDPOINT)');

  const [identityId, creds] = await Promise.all([getIdentityId(), getAwsCredentials()]);

  const regionForSigning =
    REGION_ENV || regionFromEndpoint(endpoint) || regionFromIdentityId(identityId) || '';
  if (!regionForSigning) throw new Error('Region is missing');

  // ---- ここが修正ポイント：StaticCredentialProvider を使う（ブラウザ版） ----
  const crtAuth: any = auth as any;
  // AWSCredentials 形（ブラウザ版の型は aws_access_id / aws_secret_key / aws_sts_token）
  const awsCreds = {
    aws_access_id: creds.accessKeyId,
    aws_secret_key: creds.secretAccessKey,
    aws_sts_token: creds.sessionToken,
    aws_region: regionForSigning,
  };

  // 1) ブラウザ版が expose していればそれを使う
  let provider: any;
  if (crtAuth?.StaticCredentialProvider) {
    provider = new crtAuth.StaticCredentialProvider(awsCreds);
  } else {
    // 2) 型定義のズレ対策：最低限の CredentialsProvider 実装でフォールバック
    const Base = crtAuth?.CredentialsProvider ?? class {};
    class InlineStaticProvider extends Base {
      private c = awsCreds;
      getCredentials() { return this.c; }
      async refreshCredentials() { /* no-op（必要なら期限前更新を実装） */ }
    }
    provider = new InlineStaticProvider();
  }
  // -----------------------------------------------------------------------

  // MQTT5: WebSocket + SigV4 ビルダー（MQTT5 用の正しいAPI）
  const cfgBuilder = iot.AwsIotMqtt5ClientConfigBuilder.newWebsocketMqttBuilderWithSigv4Auth(
    endpoint,
    { region: regionForSigning, credentialsProvider: provider }
  ); // ← builder 名は newWebsocketMqttBuilderWithSigv4Auth です

  // CONNECT プロパティ（ClientId=IdentityId に合わせる）
  cfgBuilder.withConnectProperties({
    clientId: identityId,
    keepAliveIntervalSeconds: 60,
  });

  const client = new mqtt5.Mqtt5Client(cfgBuilder.build());

  const start = () =>
    new Promise<void>((resolve, reject) => {
      const ok = () => { cleanup(); resolve(); };
      const ng = (e: mqtt5.ConnectionFailureEvent) => { cleanup(); reject(e.error || new Error('connection failure')); };
      const cleanup = () => {
        client.off('connectionSuccess', ok);
        client.off('connectionFailure', ng);
      };
      client.on('connectionSuccess', ok);
      client.on('connectionFailure', ng);
      client.start();
    });

  const stop = () =>
    new Promise<void>((resolve) => {
      const done = () => { client.off('stopped', done); resolve(); };
      client.on('stopped', done);
      client.stop();
    });

  return { identityId, client, start, stop };
}
