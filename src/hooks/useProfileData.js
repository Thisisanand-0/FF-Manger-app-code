import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

export function useProfileData() {
  const { user } = useAuth();
  const [contributions, setContributions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setContributions([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    // FIXED: field is `memberId`, not `userId`
    const q = query(
      collection(db, 'contributions'),
      where('memberId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = [];
      snapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      // Sort client-side: newest cycle first
      list.sort((a, b) => {
        const dateA = a.cycleDate || '';
        const dateB = b.cycleDate || '';
        return dateB.localeCompare(dateA);
      });
      setContributions(list);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching profile contributions:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  return {
    contributions,
    loading
  };
}
