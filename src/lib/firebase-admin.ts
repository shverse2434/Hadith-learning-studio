import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const isConfigured =
  Boolean(firebaseConfig?.projectId) &&
  firebaseConfig.projectId !== 'remixed-project-id';

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp(
      isConfigured
        ? {
            projectId: firebaseConfig.projectId,
          }
        : undefined
    );

export const adminAuth = getAuth(adminApp);
export const isFirebaseAdminConfigured = isConfigured;
export const ADMIN_EMAIL = 'shoffice23@gmail.com';
