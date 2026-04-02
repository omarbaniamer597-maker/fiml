// إعدادات Firebase المشتركة
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// إعدادات Firebase الخاصة بك
const firebaseConfig = {
  apiKey: "AIzaSyAK-Q5RoKCF8dNPD7oUDaMZJXjJU3EyDac",
  authDomain: "opt-64a8a.firebaseapp.com",
  projectId: "opt-64a8a",
  storageBucket: "opt-64a8a.firebasestorage.app",
  messagingSenderId: "139686755785",
  appId: "1:139686755785:web:63c4c027961b00b89f7c18",
  measurementId: "G-N6742G61DW"
};

// تهيئة Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export { db };