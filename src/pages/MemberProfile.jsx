import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAdminData } from '../hooks/useAdminData';
import { useDashboardData } from '../hooks/useDashboardData';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';

export default function MemberProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  
  // Data hooks
  const { 
    contributions: allContributions, 
    updateContribution, 
    deleteContribution, 
    addManualPayment 
  } = useAdminData();
  
  const { users, groupSettings, nextDueDate, currentCycleStr, loading } = useDashboardData();

  // Modals state
  const [editingEntry, setEditingEntry] = useState(null);
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Form states
  const [editForm, setEditForm] = useState({ amount: '', cycleDate: '', status: '', remarks: '' });
  const [addForm, setAddForm] = useState({ amount: '', cycleDate: '' });

  // Redirect non-admins
  React.useEffect(() => {
    if (!loading && !isAdmin) {
      navigate('/', { replace: true });
    }
  }, [isAdmin, loading, navigate]);

  if (loading || !isAdmin) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="spinner mx-auto mb-4" style={{ width: 32, height: 32 }} />
      </div>
    );
  }

  const member = users[id];
  if (!member) {
    return (
      <div className="min-h-dvh p-6 text-white text-center">
        <p>Member not found.</p>
        <button onClick={() => navigate('/members')} className="mt-4 text-indigo-400">Back to Directory</button>
      </div>
    );
  }

  // Filter contributions for this specific member and sort chronologically (oldest first for timeline flow)
  const memberContributions = allContributions
    .filter(c => c.memberId === id)
    .sort((a, b) => {
      const dateA = a.cycleDate || '';
      const dateB = b.cycleDate || '';
      return dateA.localeCompare(dateB); // chronological (ascending)
    });

  // Calculate Summary metrics
  const verifiedContributions = memberContributions.filter(c => c.status === 'verified');
  const pendingContributions = memberContributions.filter(c => c.status === 'claimed');
  
  const totalAmountPaid = verifiedContributions.reduce((sum, c) => sum + (c.amount || 0), 0);
  const pendingAmount = pendingContributions.reduce((sum, c) => sum + (c.amount || 0), 0);
  
  // Last payment date calculation
  const verifiedContributionsSortedByDate = [...verifiedContributions].sort((a, b) => {
    const timeA = a.verifiedAt?.toMillis ? a.verifiedAt.toMillis() : 0;
    const timeB = b.verifiedAt?.toMillis ? b.verifiedAt.toMillis() : 0;
    return timeB - timeA;
  });
  
  const lastPaymentDate = verifiedContributionsSortedByDate.length > 0 && verifiedContributionsSortedByDate[0].verifiedAt 
    ? new Date(verifiedContributionsSortedByDate[0].verifiedAt.toDate()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'None';
    
  const role = member.id === groupSettings?.adminId ? 'Admin' : 'Member';
  
  // Format Date utility
  const formatTime = (ts) => {
    if (!ts || !ts.toDate) return 'Unknown date';
    return new Date(ts.toDate()).toLocaleString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  // Handlers for edit
  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setEditForm({
      amount: entry.amount || '',
      cycleDate: entry.cycleDate || '',
      status: entry.status || 'unpaid',
      remarks: entry.remarks || ''
    });
  };

  const handleUpdateEntry = async (e) => {
    e.preventDefault();
    try {
      setIsActionLoading(true);
      await updateContribution(editingEntry.id, {
        amount: Number(editForm.amount),
        cycleDate: editForm.cycleDate,
        status: editForm.status,
        remarks: editForm.remarks
      });
      setEditingEntry(null);
    } catch (err) {
      console.error("Failed to update:", err);
      alert("Error updating contribution.");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (!window.confirm("Are you sure you want to completely delete this record?")) return;
    try {
      setIsActionLoading(true);
      await deleteContribution(editingEntry.id);
      setEditingEntry(null);
    } catch (err) {
      console.error("Failed to delete:", err);
      alert("Error deleting contribution.");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleAddEntry = async (e) => {
    e.preventDefault();
    try {
      setIsActionLoading(true);
      // We use the existing addManualPayment from useAdminData which marks it as verified
      await addManualPayment(member.id, addForm.amount, addForm.cycleDate);
      setIsAddingEntry(false);
      setAddForm({ amount: '', cycleDate: '' });
    } catch (err) {
      console.error("Failed to add entry:", err);
      alert("Error adding entry.");
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button 
          onClick={() => navigate('/members')}
          className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-2xl font-bold">Member Profile</h1>
      </div>

      {/* Basic Information Card */}
      <Card className="mb-6 overflow-visible relative">
        <div className="flex flex-col items-center text-center -mt-12 mb-4">
          <div className="w-20 h-20 rounded-full bg-indigo-600 border-4 border-[#0f0a2e] flex items-center justify-center font-bold text-3xl shadow-xl">
            {member.name.charAt(0).toUpperCase()}
          </div>
          <h2 className="text-xl font-bold mt-3">{member.name}</h2>
          <div className="flex gap-2 mt-2">
            <Badge variant={role === 'Admin' ? 'primary' : 'default'}>{role}</Badge>
            <Badge variant="success">Active</Badge>
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">Member ID</span>
            <span className="font-mono text-slate-300">{member.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Email</span>
            <span className="text-slate-300">{member.email || 'N/A'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Join Date</span>
            <span className="text-slate-300">{formatTime(member.createdAt).split(',')[0]}</span>
          </div>
        </div>
      </Card>

      {/* Contribution Summary */}
      <h2 className="text-lg font-bold mb-3">Contribution Summary</h2>
      <div className="grid grid-cols-2 gap-4 mb-8">
        <Card className="flex flex-col justify-center border-emerald-500/20 bg-emerald-500/5">
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Total Paid</p>
          <p className="text-2xl font-bold text-emerald-400">₹{totalAmountPaid}</p>
        </Card>
        <Card className="flex flex-col justify-center border-amber-500/20 bg-amber-500/5">
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Pending Amount</p>
          <p className="text-2xl font-bold text-amber-400">₹{pendingAmount}</p>
        </Card>
        <Card className="flex flex-col justify-center">
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Total Contributions</p>
          <p className="text-xl font-bold text-slate-200">{verifiedContributions.length}</p>
        </Card>
        <Card className="flex flex-col justify-center">
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Last Payment</p>
          <p className="text-sm font-bold text-slate-200">{lastPaymentDate}</p>
        </Card>
      </div>

      {/* Contribution History & Timeline */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold">Contribution History</h2>
        <button 
          onClick={() => setIsAddingEntry(true)}
          className="text-xs font-semibold px-3 py-1.5 bg-indigo-500/20 text-indigo-300 rounded-lg hover:bg-indigo-500/30 transition-colors"
        >
          + Add Entry
        </button>
      </div>

      <div className="space-y-4 mb-8">
        {memberContributions.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-6">No contribution history found.</p>
        ) : (
          memberContributions.map(entry => (
            <Card key={entry.id} className="relative overflow-hidden group">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-indigo-500 to-purple-500 opacity-50" />
              
              <div className="flex justify-between items-start pl-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-white">Cycle: {entry.cycleDate}</span>
                    {entry.status === 'verified' ? <Badge variant="success">Verified</Badge> : 
                     entry.status === 'claimed' ? <Badge variant="warning">Pending</Badge> : 
                     <Badge variant="danger">Unpaid</Badge>}
                  </div>
                  <p className="text-sm font-bold text-emerald-400">₹{entry.amount}</p>
                  
                  {entry.remarks && (
                    <p className="text-xs text-slate-400 mt-2 bg-white/5 p-2 rounded-lg italic">
                      "{entry.remarks}"
                    </p>
                  )}
                  
                  <div className="text-[10px] text-slate-500 mt-2 space-y-0.5">
                    {entry.claimedAt && <p>Claimed: {formatTime(entry.claimedAt)}</p>}
                    {entry.verifiedAt && <p>Verified: {formatTime(entry.verifiedAt)}</p>}
                  </div>
                </div>

                <button 
                  onClick={() => openEditModal(entry)}
                  className="p-2 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-white/10"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* ── Modals ── */}
      
      {/* Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <Card className="w-full max-w-sm border-slate-700 bg-slate-900 shadow-2xl">
            <h2 className="text-xl font-bold mb-4">Edit Contribution</h2>
            <form onSubmit={handleUpdateEntry} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Amount (₹)</label>
                <input 
                  type="number" 
                  value={editForm.amount}
                  onChange={e => setEditForm({...editForm, amount: e.target.value})}
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Cycle Date (YYYY-MM-DD)</label>
                <input 
                  type="text" 
                  value={editForm.cycleDate}
                  onChange={e => setEditForm({...editForm, cycleDate: e.target.value})}
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Status</label>
                <select 
                  value={editForm.status}
                  onChange={e => setEditForm({...editForm, status: e.target.value})}
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="claimed">Claimed (Pending)</option>
                  <option value="verified">Verified (Paid)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Admin Remarks (Optional)</label>
                <input 
                  type="text" 
                  value={editForm.remarks}
                  onChange={e => setEditForm({...editForm, remarks: e.target.value})}
                  placeholder="e.g. Paid in cash"
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-between">
                <button
                  type="button"
                  onClick={handleDeleteEntry}
                  disabled={isActionLoading}
                  className="px-4 py-2 text-rose-400 hover:bg-rose-500/10 rounded-lg text-sm transition-colors"
                >
                  Delete Entry
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEntry(null)}
                    disabled={isActionLoading}
                    className="px-4 py-2 text-slate-300 hover:bg-white/5 rounded-lg text-sm transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isActionLoading}
                    className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-lg text-sm font-medium transition-colors"
                  >
                    {isActionLoading ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Add Manual Entry Modal */}
      {isAddingEntry && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <Card className="w-full max-w-sm border-slate-700 bg-slate-900 shadow-2xl">
            <h2 className="text-xl font-bold mb-4">Add Manual Contribution</h2>
            <form onSubmit={handleAddEntry} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Amount (₹)</label>
                <input 
                  type="number" 
                  value={addForm.amount}
                  onChange={e => setAddForm({...addForm, amount: e.target.value})}
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-indigo-500 focus:outline-none"
                  placeholder="e.g. 100"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Cycle Date (YYYY-MM-DD)</label>
                <input 
                  type="text" 
                  value={addForm.cycleDate}
                  onChange={e => setAddForm({...addForm, cycleDate: e.target.value})}
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-white focus:border-indigo-500 focus:outline-none"
                  placeholder="e.g. 2024-05-05"
                  required
                />
              </div>
              <p className="text-xs text-amber-400/80 italic mt-2">
                This entry will be created directly as 'Verified'. You can edit remarks later.
              </p>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingEntry(false)}
                  disabled={isActionLoading}
                  className="px-4 py-2 text-slate-300 hover:bg-white/5 rounded-lg text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading}
                  className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-lg text-sm font-medium transition-colors"
                >
                  {isActionLoading ? 'Adding...' : 'Add Entry'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

    </div>
  );
}
