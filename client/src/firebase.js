import { getAnalytics, isSupported } from "firebase/analytics";
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCOKs-qgbFi-Bkc8fHLiSVtQd6Oz4YTvVM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "home-services-4f1cf.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "home-services-4f1cf",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "home-services-4f1cf.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "578400151263",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:578400151263:web:d3a1d8805a7c0b29722b6a",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-WJ7N26K3W4",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);

if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) getAnalytics(firebaseApp);
  }).catch(() => {});
}
