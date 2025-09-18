// src/lib/identity.ts
import {
  CognitoIdentityClient,
  GetIdCommand,
  GetCredentialsForIdentityCommand,
} from '@aws-sdk/client-cognito-identity';
import { getCurrentSession } from './cognito';

// ==== .env から取り込み ====
const REGION = (process.env.REACT_APP_COGNITO_REGION || '').trim();
const USER_POOL_ID = (process.env.REACT_APP_COGNITO_USER_POOL_ID || '').trim();
const IDENTITY_POOL_ID = (process.env.REACT_APP_IDENTITY_POOL_ID || '').trim();

// Identity Pool が信頼するログインプロバイダ名（Cognito User Pool）
const PROVIDER_NAME = `cognito-idp.${REGION}.amazonaws.com/${USER_POOL_ID}`;

export type AwsBasicCredentials = {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  expiration?: Date;
};

// ===== 開発時のヘルパ（JWTの中身をざっと見る用：iss/aud/token_use/exp） =====
function decodeJwtPart(s: string) {
  const pad = (v: string) => v + '='.repeat((4 - (v.length % 4)) % 4);
  return JSON.parse(atob(pad(s).replace(/-/g, '+').replace(/_/g, '/')));
}
function logIdTokenBrief(idToken: string) {
  try {
    const [h, p] = idToken.split('.');
    const header = decodeJwtPart(h);
    const payload = decodeJwtPart(p);
    // 重要ポイントだけログ（必要に応じて削ってOK）
    console.debug('[JWT]', {
      kid: header.kid,
      iss: payload.iss,
      aud: payload.aud,
      token_use: payload.token_use,
      expISO: new Date(payload.exp * 1000).toISOString(),
      nowISO: new Date().toISOString(),
    });
  } catch {
    /* noop */
  }
}

// ===== IdentityId を取得（ENV の region を明示指定） =====
export async function getIdentityId(): Promise<string> {
  console.log('[IDENTITY] getIdentityId: enter', {
    REGION,
    IDENTITY_POOL_ID,
    PROVIDER_NAME,
  });

  if (!REGION || !USER_POOL_ID || !IDENTITY_POOL_ID) {
    throw new Error('[identity.ts] ENV is missing: check REACT_APP_COGNITO_REGION / USER_POOL_ID / IDENTITY_POOL_ID');
  }

  const session = await getCurrentSession();
  if (!session?.isValid()) throw new Error('Not signed in');

  const idToken = session.getIdToken().getJwtToken();
  logIdTokenBrief(idToken);

  const client = new CognitoIdentityClient({ region: REGION });
  const out = await client.send(
    new GetIdCommand({
      IdentityPoolId: IDENTITY_POOL_ID,
      Logins: { [PROVIDER_NAME]: idToken }, // ← IDトークンを渡す（access ではない）
    })
  );

  if (!out.IdentityId) throw new Error('Failed to resolve IdentityId');
  return out.IdentityId;
}

// ===== 一時クレデンシャルを取得（GetCredentialsForIdentity） =====
export async function getAwsCredentials(identityId?: string): Promise<AwsBasicCredentials> {
  console.log('[IDENTITY] getAwsCredentials: enter', { REGION });

  if (!REGION || !USER_POOL_ID || !IDENTITY_POOL_ID) {
    throw new Error('[identity.ts] ENV is missing: check REACT_APP_COGNITO_REGION / USER_POOL_ID / IDENTITY_POOL_ID');
  }

  const session = await getCurrentSession();
  if (!session?.isValid()) throw new Error('Not signed in');

  const idToken = session.getIdToken().getJwtToken();
  logIdTokenBrief(idToken);

  const client = new CognitoIdentityClient({ region: REGION });
  const id = identityId || (await getIdentityId());

  const out = await client.send(
    new GetCredentialsForIdentityCommand({
      IdentityId: id,
      Logins: { [PROVIDER_NAME]: idToken }, // ← ここも IDトークン
    })
  );

  const creds = out.Credentials;
  if (!creds?.AccessKeyId || !creds.SecretKey || !creds.SessionToken) {
    throw new Error('Failed to obtain AWS credentials');
  }

  return {
    accessKeyId: creds.AccessKeyId,
    secretAccessKey: creds.SecretKey,
    sessionToken: creds.SessionToken,
    expiration: creds.Expiration,
  };
}
