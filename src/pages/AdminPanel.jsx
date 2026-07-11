import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAdminData } from '../hooks/useAdminData';
import Card from '../components/ui/Card';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '../firebase';

export default function AdminPanel() {
  const { isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const {
    users,
    contributions,
    expenses,
    groupSettings,
    loading: dataLoading,
    updateDueDates,
    updateContributionAmount,
    verifyPayment,
    rejectPayment,
    addManualPayment,
    addExpense
  } = useAdminData();

  // Settings form
  const [date1, setDate1] = useState('');
  const [date2, setDate2] = useState('');
  const [amount, setAmount] = useState('');
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  // Expense form
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [isAddingExpense, setIsAddingExpense] = useState(false);

  // Verification / rejection loading
  const [isVerifying, setIsVerifying] = useState(null);
  const [isRejecting, setIsRejecting] = useState(null);

  // Reminders
  const [isReminding, setIsReminding] = useState(false);

  // Member history expansion
  const [expandedMember, setExpandedMember] = useState(null);

  // Add Payment modal state
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [addPaymentMember, setAddPaymentMember] = useState('');
  const [addPaymentAmount, setAddPaymentAmount] = useState('');
  const [addPaymentDate, setAddPaymentDate] = useState('');
  const [isAddingPayment, setIsAddingPayment] = useState(false);

  // Compute current cycle string (same logic as Dashboard)
  let nextDueDate = null;
  if (groupSettings && groupSettings.dueDates && groupSettings.dueDates.length > 0) {
    const today = new Date();
    const currentDay = today.getDate();
    const sortedDates = [...groupSettings.dueDates].sort((a, b) => a - b);
    let nextDate = sortedDates.find(d => d >= currentDay);
    if (nextDate) {
      nextDueDate = new Date(today.getFullYear(), today.getMonth(), nextDate);
    } else {
      nextDueDate = new Date(today.getFullYear(), today.getMonth() + 1, sortedDates[0]);
    }
  } else {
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

  const currentCycleStr = nextDueDate
    ? `${nextDueDate.getFullYear()}-${String(nextDueDate.getMonth() + 1).padStart(2, '0')}-${String(nextDueDate.getDate()).padStart(2, '0')}`
    : '';

  // Pre-fill settings form when data loads
  React.useEffect(() => {
    if (groupSettings) {
      if (groupSettings.dueDates && date1 === '' && date2 === '') {
        setDate1(groupSettings.dueDates[0] || '');
        setDate2(groupSettings.dueDates[1] || '');
      }
      if (amount === '') {
        setAmount(groupSettings.contributionAmount || 100);
      }
    }
  }, [groupSettings]);

  // Pre-fill add payment amount
  React.useEffect(() => {
    if (groupSettings?.contributionAmount && !addPaymentAmount) {
      setAddPaymentAmount(groupSettings.contributionAmount);
    }
    if (currentCycleStr && !addPaymentDate) {
      setAddPaymentDate(currentCycleStr);
    }
  }, [groupSettings, currentCycleStr]);

  if (authLoading) return null;
  if (!isAdmin) return <Navigate to="/" replace />;

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleUpdateSettings = async (e) => {
    e.preventDefault();
    setIsUpdatingSettings(true);
    try {
      if (date1 && date2) await updateDueDates([Number(date1), Number(date2)]);
      if (amount) await updateContributionAmount(Number(amount));
      alert('Group settings updated successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to update group settings.');
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleVerify = async (contributionId) => {
    setIsVerifying(contributionId);
    try {
      await verifyPayment(contributionId);
    } catch (err) {
      console.error(err);
      alert('Failed to verify payment.');
    } finally {
      setIsVerifying(null);
    }
  };

  const handleReject = async (contributionId) => {
    if (!window.confirm('Are you sure you want to reject this payment claim?')) return;
    setIsRejecting(contributionId);
    try {
      await rejectPayment(contributionId);
    } catch (err) {
      console.error(err);
      alert('Failed to reject payment.');
    } finally {
      setIsRejecting(null);
    }
  };

  const handleSendReminder = async () => {
    setIsReminding(true);
    try {
      const functions = getFunctions(app);
      const sendManualReminder = httpsCallable(functions, 'sendManualReminder');
      const result = await sendManualReminder();
      if (result.data.success) {
        alert(`Reminders sent to ${result.data.sent} members!`);
      } else {
        alert(result.data.message || 'No tokens found.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to send reminders (Cloud Functions may not be deployed).');
    } finally {
      setIsReminding(false);
    }
  };

  const handleIndividualReminder = async (memberId) => {
    try {
      const functions = getFunctions(app);
      const sendIndividualReminder = httpsCallable(functions, 'sendIndividualReminder');
      const result = await sendIndividualReminder({ memberId });
      alert(result.data.success ? 'Reminder sent!' : (result.data.message || 'Failed.'));
    } catch (err) {
      console.error(err);
      alert('Failed to send reminder.');
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!expenseTitle || !expenseAmount) return;
    setIsAddingExpense(true);
    try {
      await addExpense(expenseTitle, expenseAmount);
      setExpenseTitle('');
      setExpenseAmount('');
      alert('Expense logged successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to log expense.');
    } finally {
      setIsAddingExpense(false);
    }
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    if (!addPaymentMember || !addPaymentAmount || !addPaymentDate) return;
    setIsAddingPayment(true);
    try {
      await addManualPayment(addPaymentMember, addPaymentAmount, addPaymentDate);
      alert('Payment added successfully!');
      setShowAddPayment(false);
      setAddPaymentMember('');
    } catch (err) {
      console.error(err);
      alert('Failed to add payment.');
    } finally {
      setIsAddingPayment(false);
    }
  };

  // ── Computed Data ──────────────────────────────────────────────────────────

  const formatDateTime = (dateValue) => {
    if (!dateValue) return '—';
    const d = dateValue.toDate ? dateValue.toDate() : new Date(dateValue);
    return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const pendingVerifications = contributions
    .filter(c => c.status === 'claimed')
    .sort((a, b) => (b.claimedAt?.toMillis() || 0) - (a.claimedAt?.toMillis() || 0));

  const ledger = [
    ...contributions.filter(c => c.status === 'verified').map(c => ({
      ...c, type: 'contribution',
      dateObj: c.cycleDate ? new Date(c.cycleDate) : new Date(0)
    })),
    ...expenses.map(e => ({
      ...e, type: 'expense',
      dateObj: e.createdAt ? e.createdAt.toDate() : new Date()
    }))
  ].sort((a, b) => b.dateObj - a.dateObj);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/')}
          className="p-2 hover:bg-white/10 rounded-full transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-2xl font-bold">Admin Panel</h1>
      </div>

      {dataLoading ? (
        <div className="flex justify-center p-8">
          <div className="spinner" style={{ width: 24, height: 24 }} />
        </div>
      ) : (
        <>
          {/* ── Verification Tickets ──────────────────────────────────── */}
          <h3 className="text-lg font-bold mb-3 text-amber-400">
            Verification Tickets
            {pendingVerifications.length > 0 && (
              <span className="ml-2 inline-flex items-center justify-center w-5 h-5 bg-amber-500 text-black text-xs rounded-full font-bold">
                {pendingVerifications.length}
              </span>
            )}
          </h3>
          {pendingVerifications.length === 0 ? (
            <Card className="p-5 mb-6 text-center text-slate-400 text-sm">
              <p>No tickets to verify.</p>
            </Card>
          ) : (
            <div className="space-y-3 mb-6">
              {pendingVerifications.map(c => (
                <Card key={c.id} className="p-4 border-amber-500/30 bg-amber-500/5">
                  <div className="mb-3 flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-amber-300">
                        🧾 {users[c.memberId]?.name || 'Unknown Member'}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        ₹{c.amount} • Cycle: {c.cycleDate}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Raised: {formatDateTime(c.claimedAt)}
                      </p>
                    </div>
                    <button 
                      onClick={() => navigate(`/members/${c.memberId}`)}
                      className="text-[10px] bg-white/5 hover:bg-white/10 px-2 py-1 rounded text-slate-300 transition-colors"
                    >
                      View History ↗
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerify(c.id)}
                      disabled={isVerifying === c.id || isRejecting === c.id}
                      className="flex-1 py-1.5 bg-emerald-500 hover:bg-emerald-600 rounded text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {isVerifying === c.id ? '...' : '✓ Verify'}
                    </button>
                    <button
                      onClick={() => handleReject(c.id)}
                      disabled={isVerifying === c.id || isRejecting === c.id}
                      className="flex-1 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 rounded text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {isRejecting === c.id ? '...' : '✕ Reject'}
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* ── Add Payment (Manual Backfill) ─────────────────────────── */}
          <Card className="p-5 mb-6 bg-emerald-500/5 border-emerald-500/20">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-emerald-400">Add Payment</h3>
                <p className="text-xs text-slate-400 mt-0.5">Manually record a verified payment</p>
              </div>
              <button
                onClick={() => setShowAddPayment(!showAddPayment)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-semibold transition-colors"
              >
                {showAddPayment ? 'Cancel' : '+ Add Payment'}
              </button>
            </div>

            {showAddPayment && (
              <form onSubmit={handleAddPayment} className="mt-4 space-y-3 border-t border-white/10 pt-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Select Member</label>
                  <select
                    value={addPaymentMember}
                    onChange={e => setAddPaymentMember(e.target.value)}
                    required
                    className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">-- Choose a member --</option>
                    {Object.values(users).map(u => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="block text-xs text-slate-400 mb-1">Amount (₹)</label>
                    <input
                      type="number"
                      min="1"
                      value={addPaymentAmount}
                      onChange={e => setAddPaymentAmount(e.target.value)}
                      required
                      className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-slate-400 mb-1">Cycle Date</label>
                    <input
                      type="date"
                      value={addPaymentDate}
                      onChange={e => setAddPaymentDate(e.target.value)}
                      required
                      className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isAddingPayment}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  {isAddingPayment ? 'Adding...' : 'Confirm & Add Payment'}
                </button>
              </form>
            )}
          </Card>

          {/* ── Group Settings ────────────────────────────────────────── */}
          <Card className="p-5 mb-6">
            <h3 className="text-lg font-bold mb-4">Group Settings</h3>
            <form onSubmit={handleUpdateSettings} className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1">Monthly Due Dates (e.g. 5 and 20)</label>
                <div className="flex gap-4">
                  <input
                    type="number" min="1" max="31" value={date1}
                    onChange={e => setDate1(e.target.value)}
                    placeholder="Day 1"
                    className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white focus:outline-none focus:border-primary-500 transition-colors"
                    required
                  />
                  <input
                    type="number" min="1" max="31" value={date2}
                    onChange={e => setDate2(e.target.value)}
                    placeholder="Day 2"
                    className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white focus:outline-none focus:border-primary-500 transition-colors"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">Contribution Amount per Cycle (₹)</label>
                <input
                  type="number" min="1" value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white focus:outline-none focus:border-primary-500 transition-colors"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isUpdatingSettings}
                className="w-full py-2.5 px-4 bg-primary-600 hover:bg-primary-500 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {isUpdatingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </form>
          </Card>

          {/* ── Push Notifications ────────────────────────────────────── */}
          <Card className="p-5 mb-6 bg-amber-500/10 border-amber-500/20">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-lg font-bold text-amber-400">Push Notifications</h3>
                <p className="text-sm text-slate-400 mt-1">Send reminder to all unpaid members.</p>
              </div>
              <button
                onClick={handleSendReminder}
                disabled={isReminding}
                className="w-full sm:w-auto px-4 py-2 bg-amber-600 hover:bg-amber-500 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isReminding ? 'Sending...' : 'Send Reminder Now'}
              </button>
            </div>
          </Card>

          {/* ── Members Overview ──────────────────────────────────────── */}
          <h3 className="text-lg font-bold mb-3 mt-6">Members Overview</h3>
          <Card padding="p-0" className="overflow-hidden mb-6">
            <ul className="divide-y divide-white/5">
              {Object.values(users || {}).map(u => {
                const userContrib = contributions.find(c => c.memberId === u.id && c.cycleDate === currentCycleStr);
                const isPaid = userContrib?.status === 'verified';
                const isClaimed = userContrib?.status === 'claimed';
                return (
                  <li key={u.id} className="p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium">{u.name}</p>
                          <p className={`text-xs font-medium ${isPaid ? 'text-emerald-400' : isClaimed ? 'text-amber-400' : 'text-rose-400'}`}>
                            {isPaid ? '✓ Paid' : isClaimed ? '⏳ Pending Verification' : '✗ Unpaid'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!isPaid && !isClaimed && (
                          <button
                            onClick={() => handleIndividualReminder(u.id)}
                            className="px-2 py-1 bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 rounded text-xs font-medium"
                          >
                            Remind
                          </button>
                        )}
                        <button
                          onClick={() => setExpandedMember(expandedMember === u.id ? null : u.id)}
                          className="px-2 py-1 border border-white/10 rounded text-xs hover:bg-white/5"
                        >
                          {expandedMember === u.id ? 'Hide' : 'History'}
                        </button>
                      </div>
                    </div>
                    {expandedMember === u.id && (
                      <div className="pt-3 border-t border-white/5">
                        <p className="text-xs font-semibold mb-2">Payment History:</p>
                        {contributions.filter(c => c.memberId === u.id).length === 0 ? (
                          <p className="text-xs text-slate-400">No records found.</p>
                        ) : (
                          contributions.filter(c => c.memberId === u.id).map(c => (
                            <div key={c.id} className="flex justify-between text-xs mb-1.5">
                              <span className="text-slate-300">{c.cycleDate}</span>
                              <span className={
                                c.status === 'verified' ? 'text-emerald-400' :
                                c.status === 'claimed' ? 'text-amber-400' :
                                'text-rose-400'
                              }>
                                {c.status === 'verified' ? '✓ Verified' :
                                 c.status === 'claimed' ? '⏳ Pending' : '✗ Unpaid'}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          {/* ── Log Expense ───────────────────────────────────────────── */}
          <Card className="p-5 mb-6">
            <h3 className="text-lg font-bold mb-4 text-rose-400">Log Group Expense</h3>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <input
                type="text"
                placeholder="Expense Title (e.g., Snacks, Dinner)"
                value={expenseTitle}
                onChange={e => setExpenseTitle(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white focus:outline-none focus:border-rose-500 transition-colors"
                required
              />
              <input
                type="number"
                placeholder="Amount (₹)"
                value={expenseAmount}
                onChange={e => setExpenseAmount(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-white focus:outline-none focus:border-rose-500 transition-colors"
                required
              />
              <button
                type="submit"
                disabled={isAddingExpense}
                className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-500 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
              >
                {isAddingExpense ? 'Logging...' : 'Log Expense'}
              </button>
            </form>
          </Card>

          {/* ── Global Ledger ─────────────────────────────────────────── */}
          <h3 className="text-lg font-bold mb-3">Global Ledger</h3>
          {ledger.length === 0 ? (
            <Card className="p-8 text-center text-slate-400">
              <p>No activity recorded yet.</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {ledger.map((item) => (
                <Card key={item.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold">
                      {item.type === 'expense' ? item.title : `Contribution — ${users[item.memberId]?.name || 'Unknown'}`}
                    </p>
                    <p className="text-sm text-slate-400">
                      {item.type === 'expense'
                        ? formatDateTime(item.createdAt)
                        : item.cycleDate}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold text-lg ${item.type === 'expense' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {item.type === 'expense' ? '-' : '+'}₹{item.amount}
                    </p>
                    {item.type === 'contribution' && (
                      <span className="text-xs text-slate-400">Verified</span>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
