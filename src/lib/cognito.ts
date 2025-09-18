// src/lib/cognito.ts
import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserPool,
  CognitoUserSession,
} from 'amazon-cognito-identity-js';

const REGION = process.env.REACT_APP_COGNITO_REGION!;
const USER_POOL_ID = process.env.REACT_APP_COGNITO_USER_POOL_ID!;
const CLIENT_ID = process.env.REACT_APP_COGNITO_CLIENT_ID!;

if (!REGION || !USER_POOL_ID || !CLIENT_ID) {
  // 起動直後に気づけるように
  // eslint-disable-next-line no-console
  console.error('Cognito env vars missing. Check .env.local');
}

const userPool = new CognitoUserPool({
  UserPoolId: USER_POOL_ID,
  ClientId: CLIENT_ID,
});

export type LoginResult = {
  session: CognitoUserSession;
  idToken: string;
  accessToken: string;
  refreshToken: string;
  username: string;
};

export const signIn = (username: string, password: string) =>
  new Promise<LoginResult>((resolve, reject) => {
    const user = new CognitoUser({ Username: username, Pool: userPool });
    const authDetails = new AuthenticationDetails({ Username: username, Password: password });

    user.authenticateUser(authDetails, {
      onSuccess: (session) => {
        resolve({
          session,
          idToken: session.getIdToken().getJwtToken(),
          accessToken: session.getAccessToken().getJwtToken(),
          refreshToken: session.getRefreshToken().getToken(),
          username,
        });
      },
      onFailure: (err) => reject(err),
      newPasswordRequired: () => {
        // 事前に admin-set-user-password --permanent 済みならここは来ない想定
        reject(new Error('Password change required. Please set permanent password.'));
      },
    });
  });

export const signOut = () => {
  const current = userPool.getCurrentUser();
  current?.signOut();
};

export const getCurrentSession = (): Promise<CognitoUserSession | null> =>
  new Promise((resolve, reject) => {
    console.log('[COGNITO] getCurrentSession: enter');
    const current = userPool.getCurrentUser();
    if (!current) return resolve(null);
    current.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err) return reject(err);
      resolve(session ?? null);
    });
  });

export const getCurrentUsername = (): string | null => {
  const current = userPool.getCurrentUser();
  return current?.getUsername() ?? null;
};
