import type { NextFunction, Request, Response } from 'express';
import { ADMIN_EMAIL, adminAuth, isFirebaseAdminConfigured } from '../lib/firebase-admin.ts';

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  isAdmin: boolean;
  isReviewer: boolean;
}

export interface AuthenticatedRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

async function resolvePrincipal(token: string): Promise<AuthenticatedPrincipal> {
  const decoded = await adminAuth.verifyIdToken(token);
  const email = (decoded.email || '').toLowerCase();
  const emailVerified = Boolean(decoded.email_verified);
  const customRole =
    typeof decoded.role === 'string' ? decoded.role.toLowerCase() : '';
  const isAdmin =
    (email === ADMIN_EMAIL && emailVerified) || customRole === 'platform_admin';
  const isReviewer =
    isAdmin ||
    customRole === 'content_reviewer' ||
    customRole === 'institution_admin';

  return {
    uid: decoded.uid,
    email,
    emailVerified,
    name: decoded.name || email || 'Signed-in Scholar',
    isAdmin,
    isReviewer,
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isFirebaseAdminConfigured) {
    res.status(503).json({
      code: 'AUTH_NOT_CONFIGURED',
      error: 'Authentication verification service is not configured.',
    });
    return;
  }

  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      code: 'UNAUTHENTICATED',
      error: 'Sign-in with a verified Firebase account is required for this operation.',
    });
    return;
  }

  try {
    req.principal = await resolvePrincipal(token);
    next();
  } catch {
    res.status(401).json({
      code: 'INVALID_TOKEN',
      error: 'Invalid or expired authentication token.',
    });
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (token && isFirebaseAdminConfigured) {
    try {
      req.principal = await resolvePrincipal(token);
    } catch {
      // Proceed unauthenticated when optional token is invalid
    }
  }
  next();
}

export function requireAdminOrReviewer(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.principal) {
    res.status(401).json({
      code: 'UNAUTHENTICATED',
      error: 'Authentication is required.',
    });
    return;
  }
  if (!req.principal.isAdmin && !req.principal.isReviewer) {
    res.status(403).json({
      code: 'FORBIDDEN',
      error: 'Only verified administrators or scholarly reviewers can perform this action.',
    });
    return;
  }
  next();
}
