// Firebase web config. These values identify the project; they are not secrets.
// Access is enforced by firestore.rules (allowlisted Google accounts only).
export const firebaseConfig = {
  apiKey: 'REPLACE_ME',
  authDomain: 'REPLACE_ME.firebaseapp.com',
  projectId: 'REPLACE_ME',
  storageBucket: 'REPLACE_ME.firebasestorage.app',
  messagingSenderId: 'REPLACE_ME',
  appId: 'REPLACE_ME',
}

export const firebaseConfigured = !Object.values(firebaseConfig).some((v) => v.includes('REPLACE_ME'))
