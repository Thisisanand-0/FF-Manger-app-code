import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyBZ2zcUaATHFNr2lmSE9Asz1geLDvLoK8g",
  authDomain: "ff-manger.firebaseapp.com",
  projectId: "ff-manger",
  storageBucket: "ff-manger.firebasestorage.app",
  messagingSenderId: "622150804896",
  appId: "1:622150804896:web:cfcec8e00a1406f607f0c5",
  measurementId: "G-PF134CX9FP"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const messaging = typeof window !== 'undefined' && 'serviceWorker' in navigator ? getMessaging(app) : null;
