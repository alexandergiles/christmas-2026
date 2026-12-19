// Firebase web config. These values identify the project; they are not secrets.
// Access is enforced by firestore.rules (allowlisted Google accounts only).
export const firebaseConfig = {
  apiKey: 'AIzaSyBSdsgM6vusFdF730fISabSZDgr8DckRWA',
  authDomain: 'christmas-2026-d2124.firebaseapp.com',
  projectId: 'christmas-2026-d2124',
  storageBucket: 'christmas-2026-d2124.firebasestorage.app',
  messagingSenderId: '124188967991',
  appId: '1:124188967991:web:e783a27dd3c0c9b35d6bb2',
}

export const firebaseConfigured = !Object.values(firebaseConfig).some((v) => v.includes('REPLACE_ME'))
