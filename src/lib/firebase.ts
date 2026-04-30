import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithCustomToken,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyBoKNUzg2f-7VTPWATBOdH1eSPxEl7NHuc',
  authDomain: 'wms-byivs.firebaseapp.com',
  projectId: 'wms-byivs',
  storageBucket: 'wms-byivs.firebasestorage.app',
  messagingSenderId: '514946563927',
  appId: '1:514946563927:web:3ab28e2b49db455f100812',
};

export const app: FirebaseApp = initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({ prompt: 'select_account' });

export {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithCustomToken,
  type User,
};
