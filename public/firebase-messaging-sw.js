importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyBZ2zcUaATHFNr2lmSE9Asz1geLDvLoK8g",
  authDomain: "ff-manger.firebaseapp.com",
  projectId: "ff-manger",
  storageBucket: "ff-manger.firebasestorage.app",
  messagingSenderId: "622150804896",
  appId: "1:622150804896:web:cfcec8e00a1406f607f0c5",
  measurementId: "G-PF134CX9FP"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/icon-192x192.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
