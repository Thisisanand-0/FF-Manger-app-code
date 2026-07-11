import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, onSnapshot, doc, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

export function useAdminData() {
  const { user, loading: authLoading } = useAuth();
  const [contributions, setContributions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [users, setUsers] = useState({});
  const [groupSettings, setGroupSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) return;

    let unsubContributions, unsubExpenses, unsubSettings, unsubUsers;
    setLoading(true);

    try {
      // 1. Fetch group settings
      unsubSettings = onSnapshot(doc(db, 'group_settings', 'main'), (docSnap) => {
        if (docSnap.exists()) {
          setGroupSettings(docSnap.data());
        }
      });

      // 2. Fetch all contributions (no orderBy to avoid index requirement)
      unsubContributions = onSnapshot(collection(db, 'contributions'), (snapshot) => {
        const list = [];
        snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
        // Sort client-side: newest first
        list.sort((a, b) => {
          const dateA = a.cycleDate || '';
          const dateB = b.cycleDate || '';
          return dateB.localeCompare(dateA);
        });
        setContributions(list);
      });

      // 3. Fetch all expenses
      unsubExpenses = onSnapshot(collection(db, 'expenses'), (snapshot) => {
        const list = [];
        snapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
        list.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
        setExpenses(list);
      });

      // 4. Fetch users
      unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        const usersObj = {};
        snapshot.forEach(doc => {
          usersObj[doc.id] = { id: doc.id, ...doc.data() };
        });
        setUsers(usersObj);
      });

      setTimeout(() => setLoading(false), 500);
    } catch (err) {
      console.error("Admin data error:", err);
      setLoading(false);
    }

    return () => {
      if (unsubSettings) unsubSettings();
      if (unsubContributions) unsubContributions();
      if (unsubExpenses) unsubExpenses();
      if (unsubUsers) unsubUsers();
    };
  }, [user, authLoading]);

  // Update due dates
  const updateDueDates = async (dates) => {
    await setDoc(doc(db, 'group_settings', 'main'), { dueDates: dates }, { merge: true });
  };

  // Update contribution amount
  const updateContributionAmount = async (amount) => {
    await setDoc(doc(db, 'group_settings', 'main'), { contributionAmount: Number(amount) }, { merge: true });
  };

  // Verify a payment claim → sets status to "verified"
  const verifyPayment = async (contributionId) => {
    await updateDoc(doc(db, 'contributions', contributionId), {
      status: 'verified',
      verifiedAt: serverTimestamp(),
      verifiedBy: user.uid
    });
  };

  // Reject a payment claim → sets status back to "unpaid"
  const rejectPayment = async (contributionId) => {
    await updateDoc(doc(db, 'contributions', contributionId), {
      status: 'unpaid',
      rejectedAt: serverTimestamp(),
      rejectedBy: user.uid,
      claimedAt: null
    });
  };

  // Admin manually adds a verified payment for any member (backfill)
  const addManualPayment = async (memberId, amount, cycleDate) => {
    const docId = `${memberId}_${cycleDate}`;
    await setDoc(doc(db, 'contributions', docId), {
      memberId,
      amount: Number(amount),
      cycleDate,
      status: 'verified',
      verifiedAt: serverTimestamp(),
      verifiedBy: user.uid,
      createdAt: serverTimestamp(),
      addedManually: true
    }, { merge: true });
  };

  // Log an expense
  const addExpense = async (title, amount) => {
    await addDoc(collection(db, 'expenses'), {
      title,
      amount: Number(amount),
      createdBy: user.uid,
      createdAt: serverTimestamp()
    });
  };

  // Update a contribution's details (admin edit)
  const updateContribution = async (contributionId, data) => {
    await updateDoc(doc(db, 'contributions', contributionId), {
      ...data,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid
    });
  };

  // Delete a contribution
  const deleteContribution = async (contributionId) => {
    await deleteDoc(doc(db, 'contributions', contributionId));
  };

  return {
    users,
    contributions,
    expenses,
    groupSettings,
    loading,
    updateDueDates,
    updateContributionAmount,
    verifyPayment,
    rejectPayment,
    addManualPayment,
    addExpense,
    updateContribution,
    deleteContribution
  };
}
