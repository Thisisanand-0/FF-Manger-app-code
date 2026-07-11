const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentUpdated, onDocumentCreated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();
const messaging = admin.messaging();

// ─────────────────────────────────────────────────────────────────────────────
// 1. Scheduled Job: Daily Check for Upcoming Due Dates
// ─────────────────────────────────────────────────────────────────────────────
exports.dailyDueDateReminder = onSchedule("0 10 * * *", async (event) => {
  console.log("Running daily due date reminder check...");

  const settingsDoc = await db.collection("group_settings").doc("main").get();
  if (!settingsDoc.exists) return;
  const settings = settingsDoc.data();
  const dueDates = settings.dueDates || [];

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowDay = tomorrow.getDate();

  if (!dueDates.includes(tomorrowDay)) {
    console.log(`Tomorrow (${tomorrowDay}) is not a due date. Exiting.`);
    return;
  }

  console.log(`Tomorrow (${tomorrowDay}) is a due date! Sending reminders.`);

  const usersSnap = await db.collection("users").where("fcmToken", "!=", "").get();
  if (usersSnap.empty) return;

  const tokens = [];
  usersSnap.forEach(doc => {
    const data = doc.data();
    if (data.fcmToken) tokens.push(data.fcmToken);
  });

  if (tokens.length === 0) return;

  const message = {
    notification: {
      title: "Upcoming Contribution Due! ⏰",
      body: `Friendly reminder: Your contribution is due tomorrow (the ${tomorrowDay}th).`
    },
    tokens
  };

  try {
    const response = await messaging.sendEachForMulticast(message);
    console.log(`${response.successCount} messages sent, ${response.failureCount} failed.`);
  } catch (error) {
    console.error("Error sending due date reminders:", error);
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// 2. Callable: Manual Reminder by Admin (to all unpaid members)
// ─────────────────────────────────────────────────────────────────────────────
exports.sendManualReminder = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "User must be logged in.");

  const settingsDoc = await db.collection("group_settings").doc("main").get();
  const settings = settingsDoc.data();
  if (settings.adminId !== request.auth.uid) {
    throw new HttpsError("permission-denied", "Only the admin can send manual reminders.");
  }

  const usersSnap = await db.collection("users").where("fcmToken", "!=", "").get();
  const tokens = [];
  usersSnap.forEach(doc => {
    const data = doc.data();
    if (data.fcmToken && doc.id !== request.auth.uid) {
      tokens.push(data.fcmToken);
    }
  });

  if (tokens.length === 0) {
    return { success: false, message: "No users with notification tokens found." };
  }

  const message = {
    notification: {
      title: "Payment Reminder 🔔",
      body: "The admin has requested a reminder for pending contributions. Please check the dashboard!"
    },
    tokens
  };

  try {
    const response = await messaging.sendEachForMulticast(message);
    return { success: true, sent: response.successCount, failed: response.failureCount };
  } catch (error) {
    console.error("Error sending manual reminder:", error);
    throw new HttpsError("internal", "Failed to send notifications.");
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// 3. Callable: Individual Reminder by Admin
// ─────────────────────────────────────────────────────────────────────────────
exports.sendIndividualReminder = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "User must be logged in.");

  const settingsDoc = await db.collection("group_settings").doc("main").get();
  const settings = settingsDoc.data();
  if (settings.adminId !== request.auth.uid) {
    throw new HttpsError("permission-denied", "Only the admin can send reminders.");
  }

  const { memberId } = request.data;
  if (!memberId) throw new HttpsError("invalid-argument", "Member ID is required.");

  const userDoc = await db.collection("users").doc(memberId).get();
  if (!userDoc.exists) throw new HttpsError("not-found", "Member not found.");

  const userData = userDoc.data();
  if (!userData.fcmToken) {
    return { success: false, message: "This member has not enabled notifications." };
  }

  const message = {
    notification: {
      title: "Payment Reminder 🔔",
      body: "The admin has sent you a reminder for your pending contribution. Please check the dashboard!"
    },
    token: userData.fcmToken
  };

  try {
    await messaging.send(message);
    return { success: true };
  } catch (error) {
    console.error("Error sending individual reminder:", error);
    throw new HttpsError("internal", "Failed to send notification.");
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// 4. Firestore Trigger: Notify admin when a member raises a payment claim
// ─────────────────────────────────────────────────────────────────────────────
exports.onPaymentClaimed = onDocumentUpdated("contributions/{contributionId}", async (event) => {
  const newValue = event.data.after.data();
  const previousValue = event.data.before.data();

  // Only trigger when status changes TO "claimed"
  if (newValue.status !== "claimed" || previousValue.status === "claimed") return;

  // Get admin's FCM token from group_settings → then users
  const settingsDoc = await db.collection("group_settings").doc("main").get();
  if (!settingsDoc.exists) return;
  const adminId = settingsDoc.data().adminId;
  if (!adminId) return;

  const adminDoc = await db.collection("users").doc(adminId).get();
  if (!adminDoc.exists) return;
  const adminData = adminDoc.data();
  if (!adminData.fcmToken) return;

  // Get the member's name
  const memberDoc = await db.collection("users").doc(newValue.memberId).get();
  const memberName = memberDoc.exists ? memberDoc.data().name : "A member";

  const message = {
    notification: {
      title: "New Payment Claim 🧾",
      body: `${memberName} has claimed payment of ₹${newValue.amount} for cycle ${newValue.cycleDate}. Please verify.`
    },
    token: adminData.fcmToken
  };

  try {
    await messaging.send(message);
    console.log(`Claim notification sent to admin for member ${newValue.memberId}`);
  } catch (error) {
    console.error("Error sending claim notification to admin:", error);
  }
});


// ─────────────────────────────────────────────────────────────────────────────
// 5. Firestore Trigger: Notify member when payment is Verified or Rejected
// ─────────────────────────────────────────────────────────────────────────────
exports.onContributionStatusChanged = onDocumentUpdated("contributions/{contributionId}", async (event) => {
  const newValue = event.data.after.data();
  const previousValue = event.data.before.data();

  if (newValue.status === previousValue.status) return; // no change

  const userDoc = await db.collection("users").doc(newValue.memberId).get();
  if (!userDoc.exists) return;
  const userData = userDoc.data();
  if (!userData.fcmToken) return;

  let title, body;

  if (newValue.status === "verified" && previousValue.status !== "verified") {
    title = "Payment Verified! ✅";
    body = `Your contribution of ₹${newValue.amount} for cycle ${newValue.cycleDate} has been verified by the admin.`;
  } else if (newValue.status === "unpaid" && previousValue.status === "claimed") {
    title = "Payment Claim Rejected ❌";
    body = `Your payment claim for cycle ${newValue.cycleDate} was rejected. Please contact the admin or re-submit.`;
  } else {
    return; // Don't notify for other transitions
  }

  const message = {
    notification: { title, body },
    token: userData.fcmToken
  };

  try {
    await messaging.send(message);
    console.log(`Status change notification sent to ${newValue.memberId}: ${newValue.status}`);
  } catch (error) {
    console.error("Error sending status change notification:", error);
  }
});
