import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/auth-crypto.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type UserRole = 'STUDENT' | 'FACULTY' | 'ADMIN';

export interface AuthenticatedDbUser {
  id: number;
  uid: string | null;
  email: string;
  role: UserRole;
  fullName: string;
  avatarUrl: string | null;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  dbUser?: AuthenticatedDbUser;
  firebaseDecoded?: {
    uid: string;
    email?: string;
    name?: string;
    picture?: string;
  };
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  // 1. Check server-signed AttendEase session token first
  const session = verifySessionToken(token);
  if (session) {
    try {
      const found = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
      if (!found.length || !found[0].isActive) {
        return res.status(401).json({ error: 'Account is inactive or not found.' });
      }
      const u = found[0];
      req.dbUser = {
        id: u.id,
        uid: u.uid,
        email: u.email,
        role: u.role as UserRole,
        fullName: u.fullName,
        avatarUrl: u.avatarUrl,
        isActive: u.isActive,
      };
      return next();
    } catch (error) {
      console.error('Session user lookup error:', error);
      return res.status(500).json({ error: 'Authentication lookup failed.' });
    }
  }

  // 2. Otherwise verify Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseDecoded = {
      uid: decoded.uid,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    };

    const byUid = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    if (byUid.length) {
      const u = byUid[0];
      if (!u.isActive) {
        return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      }
      req.dbUser = {
        id: u.id,
        uid: u.uid,
        email: u.email,
        role: u.role as UserRole,
        fullName: u.fullName,
        avatarUrl: u.avatarUrl,
        isActive: u.isActive,
      };
      return next();
    }

    if (decoded.email) {
      const byEmail = await db
        .select()
        .from(users)
        .where(eq(users.email, decoded.email.toLowerCase()))
        .limit(1);
      if (byEmail.length) {
        const u = byEmail[0];
        if (!u.isActive) {
          return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
        }
        req.dbUser = {
          id: u.id,
          uid: u.uid,
          email: u.email,
          role: u.role as UserRole,
          fullName: u.fullName,
          avatarUrl: u.avatarUrl,
          isActive: u.isActive,
        };
        return next();
      }
    }

    // Valid Firebase token, user not yet synced (handled by /api/auth/firebase-sync)
    return next();
  } catch (error) {
    console.error('Token verification failed:', error);
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Profile not initialized. Please complete sign in.' });
    }
    if (!allowedRoles.includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'Access denied for your current role.' });
    }
    return next();
  };
};
