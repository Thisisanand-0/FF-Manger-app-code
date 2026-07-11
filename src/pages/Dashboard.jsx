import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useDashboardData } from '../hooks/useDashboardData';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import { db } from '../firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export default function Dashboard() {
  const { user, userData, isAdmin } = useAuth();
  const {
    users,
    contributions,
    totalBalance,
    nextDueDate,
    currentCycleStr,
    groupSettings,
    loading,
    error
  } = useDashboardData();

  const [isActionLoading, setIsActionLoading] = useState(false);

  // Initial group setup (only shown if no group_settings exist)
  const handleInitializeGroup = async () => {
    try {
      setIsActionLoading(true);
      await setDoc(doc(db, 'group_settings', 'main'), {
        adminId: user.uid,
        dueDates: [5, 20],
        contributionAmount: 100,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error("Error initializing group:", err);
      alert("Failed to initialize group.");
    } finally {
      setIsActionLoading(false);
    }
  };

  // Admin generates contribution records for current cycle
  const handleGenerateCycle = async () => {
    if (!isAdmin) return;
    try {
      setIsActionLoading(true);
      const batchPromises = Object.keys(users).map(uid => {
        const docId = `${uid}_${currentCycleStr}`;
        const existing = contributions.find(c => c.id === docId);
        if (existing) return Promise.resolve();
        return setDoc(doc(db, 'contributions', docId), {
          memberId: uid,
          amount: groupSettings?.contributionAmount || 100,
          status: 'unpaid',
          cycleDate: currentCycleStr,
          createdAt: serverTimestamp()
        });
      });
      await Promise.all(batchPromises);
      alert('Cycle generated successfully!');
    } catch (err) {
      console.error("Error generating cycle:", err);
      alert("Failed to generate cycle.");
    } finally {
      setIsActionLoading(false);
    }
  };

  // Member claims they have paid — creates/updates contribution doc
  const handleMarkAsPaid = async (contributionId) => {
    try {
      setIsActionLoading(true);
      await setDoc(doc(db, 'contributions', contributionId), {
        memberId: user.uid,
        amount: groupSettings?.contributionAmount || 100,
        status: 'claimed',
        cycleDate: currentCycleStr,
        claimedAt: serverTimestamp()
      }, { merge: true });
    } catch (err) {
      console.error("Error claiming payment:", err);
      alert("Failed to submit payment verification request.");
    } finally {
      setIsActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-white">
        <div className="spinner mx-auto mb-4" style={{ width: 32, height: 32 }} />
        <p className="text-slate-400">Loading Dashboard...</p>
      </div>
    );
  }

  if (!groupSettings) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-white">
        <Card className="max-w-md w-full text-center">
          <h2 className="text-2xl font-bold mb-4">Welcome to FriendFund!</h2>
          <p className="text-slate-300 mb-6 text-sm">
            This group hasn't been set up yet. If you are the one holding the money, click below to become the Admin.
          </p>
          <button
            onClick={handleInitializeGroup}
            disabled={isActionLoading}
            className="w-full py-3 bg-indigo-500 hover:bg-indigo-600 rounded-xl font-medium transition-colors"
          >
            {isActionLoading ? 'Initializing...' : 'Initialize Group as Admin'}
          </button>
        </Card>
      </div>
    );
  }

  const currentCycleContributions = contributions.filter(c => c.cycleDate === currentCycleStr);
  const myCurrentContribution = currentCycleContributions.find(c => c.memberId === user.uid);
  const allGenerated = currentCycleContributions.length >= Object.keys(users).length;

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold">Welcome, {userData?.name || 'User'}!</h1>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant={isAdmin ? 'primary' : 'default'}>
              {isAdmin ? 'Admin' : 'Member'}
            </Badge>
          </div>
        </div>
      </div>

      {/* Total Balance Card */}
      <Card className="mb-6 bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border-indigo-500/30">
        <h2 className="text-sm font-medium text-indigo-300 uppercase tracking-wider mb-1">
          Total Group Balance
        </h2>
        <div className="text-4xl font-bold">₹{totalBalance}</div>
      </Card>

      {/* Upcoming Due Date */}
      <Card className="mb-6 flex justify-between items-center">
        <div>
          <h3 className="text-sm text-slate-400">Next Contribution Due</h3>
          <p className="font-semibold text-lg">{nextDueDate}</p>
        </div>
        <div className="text-right">
          <h3 className="text-sm text-slate-400">Amount</h3>
          <p className="font-semibold text-lg text-rose-400">₹{groupSettings?.contributionAmount || 100}</p>
        </div>
      </Card>

      {/* Admin: Generate Cycle button */}
      {isAdmin && !allGenerated && Object.keys(users).length > 0 && (
        <Card className="mb-6 bg-amber-500/10 border-amber-500/20 p-4">
          <p className="text-sm text-amber-300 mb-3">
            Contribution records for the current cycle haven't been generated yet.
          </p>
          <button
            onClick={handleGenerateCycle}
            disabled={isActionLoading}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {isActionLoading ? 'Generating...' : 'Generate Cycle Records'}
          </button>
        </Card>
      )}

      {/* My Status */}
      <h2 className="text-xl font-bold mb-4 mt-2">My Status</h2>
      <Card className="mb-8">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-slate-400 mb-1">Current Cycle ({currentCycleStr})</p>
            {!myCurrentContribution || myCurrentContribution.status === 'unpaid' ? (
              <Badge variant="danger">Unpaid</Badge>
            ) : myCurrentContribution.status === 'claimed' ? (
              <Badge variant="warning">Pending Verification</Badge>
            ) : (
              <Badge variant="success">Verified ✓</Badge>
            )}
          </div>

          {(!myCurrentContribution || myCurrentContribution.status === 'unpaid') && (
            <button
              onClick={() => handleMarkAsPaid(`${user.uid}_${currentCycleStr}`)}
              disabled={isActionLoading}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              {isActionLoading ? '...' : 'Verify my payment'}
            </button>
          )}
          {myCurrentContribution?.status === 'claimed' && (
            <p className="text-xs text-amber-400">Waiting for admin approval</p>
          )}
        </div>
      </Card>

      {/* Group Overview */}
      <h2 className="text-xl font-bold mb-4">Group Overview</h2>
      <Card padding="p-0" className="overflow-hidden mb-8">
        <ul className="divide-y divide-white/5">
          {Object.values(users).map(u => {
            const userContrib = currentCycleContributions.find(c => c.memberId === u.id);
            return (
              <li key={u.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium">{u.name} {u.id === user.uid && '(You)'}</p>
                    <p className="text-xs text-slate-400">{u.id === groupSettings?.adminId ? 'Admin' : 'Member'}</p>
                  </div>
                </div>

                <div className="text-right">
                  {!userContrib ? (
                    <Badge>Not Started</Badge>
                  ) : (
                    <>
                      {userContrib.status === 'unpaid' && <Badge variant="danger">Unpaid</Badge>}
                      {userContrib.status === 'claimed' && <Badge variant="warning">Pending</Badge>}
                      {userContrib.status === 'verified' && <Badge variant="success">Paid ✓</Badge>}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
