import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { VercelRequest } from '@vercel/node';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
  }
}

function getAdminApp() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!serviceAccountJson) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured.');
  }

  const serviceAccount = JSON.parse(serviceAccountJson);
  return getApps()[0] || initializeApp({ credential: cert(serviceAccount) });
}

export function getAdminServices() {
  const app = getAdminApp();
  return {
    auth: getAuth(app),
    db: getFirestore(app),
  };
}

export async function requireUserId(req: VercelRequest): Promise<string> {
  const authorization = req.headers.authorization;
  const match = authorization?.match(/^Bearer (.+)$/i);
  if (!match) throw new ApiError('Sign in is required.', 401);

  const { auth } = getAdminServices();
  try {
    const token = await auth.verifyIdToken(match[1]);
    return token.uid;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('The sign-in token is invalid or expired.', 401);
  }
}

export { FieldValue };
