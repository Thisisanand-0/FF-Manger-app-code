import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, collection, onSnapshot, query, orderBy } from 'firebase/firestore';

export function useDashboardData() {
  const [groupSettings, setGroupSettings] = useState(null);
  const [users, setUsers] = useState({});
  const [contributions, setContributions] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let unsubSettings, unsubUsers, unsubContributions, unsubExpenses;

    try {
      // 1. Group Settings
      unsubSettings = onSnapshot(doc(db, 'group_settings', 'main'), (docSnap) => {
        if (docSnap.exists()) {
          setGroupSettings(docSnap.data());
        } else {
          setGroupSettings(null);
        }
      });

      // 2. Users (map by ID for easy lookup)
      unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        const usersMap = {};
        snapshot.forEach((doc) => {
          usersMap[doc.id] = { id: doc.id, ...doc.data() };
        });
        setUsers(usersMap);
      });

      // 3. Contributions (we can filter by current cycle date on the client for simplicity right now)
      const qContributions = query(collection(db, 'contributions'));
      unsubContributions = onSnapshot(qContributions, (snapshot) => {
        const list = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() });
        });
        setContributions(list);
      });

      // 4. Expenses
      const qExpenses = query(collection(db, 'expenses'));
      unsubExpenses = onSnapshot(qExpenses, (snapshot) => {
        const list = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...doc.data() });
        });
        setExpenses(list);
      });

      // Small delay to ensure initial loads are done
      setTimeout(() => setLoading(false), 500);

    } catch (err) {
      console.error("Error setting up dashboard listeners:", err);
      setError(err.message);
      setLoading(false);
    }

    return () => {
      if (unsubSettings) unsubSettings();
      if (unsubUsers) unsubUsers();
      if (unsubContributions) unsubContributions();
      if (unsubExpenses) unsubExpenses();
    };
  }, []);

  // Compute calculated values
  const totalVerifiedContributions = contributions
    .filter(c => c.status === 'verified')
    .reduce((sum, c) => sum + (c.amount || 0), 0);
    
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  
  const totalBalance = totalVerifiedContributions - totalExpenses;

  // Calculate next due date
  let nextDueDate = null;
  if (groupSettings && groupSettings.dueDates && groupSettings.dueDates.length > 0) {
    const today = new Date();
    const currentDay = today.getDate();
    const sortedDates = [...groupSettings.dueDates].sort((a, b) => a - b);
    
    // Find next upcoming date this month
    let nextDate = sortedDates.find(d => d >= currentDay);
    
    if (nextDate) {
      nextDueDate = new Date(today.getFullYear(), today.getMonth(), nextDate);
    } else {
      // If none left this month, take the first date of next month
      nextDueDate = new Date(today.getFullYear(), today.getMonth() + 1, sortedDates[0]);
    }
  } else {
    // Default fallback dates if not set in DB
    const today = new Date();
    const currentDay = today.getDate();
    if (currentDay <= 5) {
      nextDueDate = new Date(today.getFullYear(), today.getMonth(), 5);
    } else if (currentDay <= 20) {
      nextDueDate = new Date(today.getFullYear(), today.getMonth(), 20);
    } else {
      nextDueDate = new Date(today.getFullYear(), today.getMonth() + 1, 5);
    }
  }

  // Format the due date (e.g. "5 May 2024")
  const formattedDueDate = nextDueDate 
    ? nextDueDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Not Set';
    
  // Cycle string for current tracking (e.g., "2024-05-05")
  const currentCycleStr = nextDueDate 
    ? `${nextDueDate.getFullYear()}-${String(nextDueDate.getMonth() + 1).padStart(2, '0')}-${String(nextDueDate.getDate()).padStart(2, '0')}`
    : '';

  return {
    groupSettings,
    users,
    contributions,
    expenses,
    totalBalance,
    nextDueDate: formattedDueDate,
    currentCycleStr,
    loading,
    error
  };
}
