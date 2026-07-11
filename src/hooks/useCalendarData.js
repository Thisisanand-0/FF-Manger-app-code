import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot, doc } from 'firebase/firestore';

export function useCalendarData() {
  const [contributions, setContributions] = useState([]);
  const [usersCount, setUsersCount] = useState(0);
  const [groupSettings, setGroupSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubContributions, unsubUsers, unsubSettings;

    try {
      // 1. Group settings (for due dates + contribution amount)
      unsubSettings = onSnapshot(doc(db, 'group_settings', 'main'), (docSnap) => {
        setGroupSettings(docSnap.exists() ? docSnap.data() : null);
      });

      // 2. Users count
      unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        setUsersCount(snapshot.docs.length);
      });

      // 3. All contributions
      unsubContributions = onSnapshot(collection(db, 'contributions'), (snapshot) => {
        const list = [];
        snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
        setContributions(list);
      });

      setTimeout(() => setLoading(false), 400);
    } catch (err) {
      console.error("Error setting up calendar listeners:", err);
      setLoading(false);
    }

    return () => {
      if (unsubSettings) unsubSettings();
      if (unsubUsers) unsubUsers();
      if (unsubContributions) unsubContributions();
    };
  }, []);

  /**
   * Build cycleStatuses: key = "YYYY-MM-DD", value = "green" | "yellow" | "red" | "upcoming"
   *
   * Logic:
   *  - If ALL members verified → green
   *  - If some verified but not all and date is past → red (overdue)
   *  - If date is today or future, not fully paid → yellow (pending)
   *  - Due dates with NO contributions yet → yellow (upcoming) if future, red if past
   */
  const cycleStatuses = {};

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDates = groupSettings?.dueDates || [5, 20];

  // Generate a reasonable range: 6 months back to 6 months forward
  if (usersCount > 0) {
    // First, process dates that HAVE contributions
    const grouped = {};
    contributions.forEach(c => {
      if (!c.cycleDate) return;
      if (!grouped[c.cycleDate]) grouped[c.cycleDate] = [];
      grouped[c.cycleDate].push(c);
    });

    Object.keys(grouped).forEach(dateStr => {
      const cycleContribs = grouped[dateStr];
      const verifiedCount = cycleContribs.filter(c => c.status === 'verified').length;
      const cycleDate = new Date(dateStr + 'T00:00:00');

      if (verifiedCount >= usersCount) {
        cycleStatuses[dateStr] = 'green';
      } else if (cycleDate < today) {
        cycleStatuses[dateStr] = 'red'; // Past and not fully paid
      } else {
        cycleStatuses[dateStr] = 'yellow'; // Present/future with pending payments
      }
    });

    // Then, add due dates that have NO contributions yet (upcoming/overdue)
    for (let monthOffset = -6; monthOffset <= 6; monthOffset++) {
      const refDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
      dueDates.forEach(dayNum => {
        const dateStr = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        if (!cycleStatuses[dateStr]) {
          const cycleDate = new Date(dateStr + 'T00:00:00');
          if (cycleDate < today) {
            // Past due date with no records — don't mark as red since group may not have existed
            // Only mark past dates within last 3 months to avoid false positives
            const threeMonthsAgo = new Date(today);
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
            if (cycleDate >= threeMonthsAgo) {
              cycleStatuses[dateStr] = 'upcoming'; // Neutral — no data for this past date
            }
          } else {
            cycleStatuses[dateStr] = 'upcoming'; // Future due date, no records yet
          }
        }
      });
    }
  }

  return {
    cycleStatuses,
    groupSettings,
    loading
  };
}
