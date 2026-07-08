import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBZZzcUaATHF4r2lmSE9AszlgEL0vLoK8g",
  authDomain: "ff-manger.firebaseapp.com",
  projectId: "ff-manger",
  storageBucket: "ff-manger.firebasestorage.app",
  messagingSenderId: "622158094896",
  appId: "1:622158094896:web:cfcec8e08a1406f607f0c5",
  measurementId: "G-PF134CX9FP"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
