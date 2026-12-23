"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

/**
 * Firebase, named entirely by public NEXT_PUBLIC_* variables.
 *
 * The web config is not a secret: it only names the project. What protects a
 * person's data is the rule in `firestore.rules`, which lets a signed-in
 * visitor read and write their own document and nothing else. Nothing here
 * runs on the server, and nothing is initialised until a page that needs an
 * account asks for it — so when the variables are empty the rest of the site
 * behaves exactly as it did before accounts existed.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

/** True only when a project is actually named. Empty config means accounts off. */
export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let cachedApp: FirebaseApp | null = null;

function app(): FirebaseApp {
  if (!firebaseConfigured) throw new Error("Firebase is not configured");
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length ? getApp() : initializeApp(config);
  return cachedApp;
}

export const firebaseAuth = (): Auth => getAuth(app());
export const firestoreDb = (): Firestore => getFirestore(app());
