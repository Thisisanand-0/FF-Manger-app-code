import React from 'react';
import { useDashboardData } from '../hooks/useDashboardData';
import { useAuth } from '../contexts/AuthContext';
import Card from '../components/ui/Card';

export default function HistoryPage() {
  const { user } = useAuth();
  const { users, contributions, expenses, loading } = useDashboardData();

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-white">
        <div className="spinner mx-auto mb-4" style={{ width: 32, height: 32 }} />
        <p className="text-slate-400">Loading History...</p>
      </div>
    );
  }

  // Merge contributions + expenses into a single timeline, newest first
  const timeline = [
    ...contributions.map(c => ({
      id: c.id,
      type: 'contribution',
      memberName: users[c.memberId]?.name || 'Unknown',
      memberId: c.memberId,
      amount: c.amount,
      cycleDate: c.cycleDate,
      status: c.status,
      claimedAt: c.claimedAt,
      verifiedAt: c.verifiedAt,
      sortKey: c.verifiedAt?.toMillis?.() || c.claimedAt?.toMillis?.() || new Date(c.cycleDate || 0).getTime()
    })),
    ...expenses.map(e => ({
      id: e.id,
      type: 'expense',
      memberName: users[e.createdBy]?.name || 'Admin',
      amount: e.amount,
      title: e.title,
      status: 'expense',
      sortKey: e.createdAt?.toMillis?.() || 0
    }))
  ].sort((a, b) => b.sortKey - a.sortKey);

  const getStatusConfig = (status) => {
    switch (status) {
      case 'verified':
        return {
          label: '✓ Verified',
          dot: 'bg-emerald-500',
          badge: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
          card: 'border-l-emerald-500'
        };
      case 'claimed':
        return {
          label: '⏳ Pending Verification',
          dot: 'bg-amber-400',
          badge: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
          card: 'border-l-amber-400'
        };
      case 'unpaid':
        return {
          label: '✗ Unpaid',
          dot: 'bg-rose-500',
          badge: 'bg-rose-500/20 text-rose-400 border border-rose-500/30',
          card: 'border-l-rose-500'
        };
      case 'expense':
        return {
          label: 'Expense',
          dot: 'bg-rose-400',
          badge: 'bg-rose-500/20 text-rose-400 border border-rose-500/30',
          card: 'border-l-rose-400'
        };
      default:
        return {
          label: status,
          dot: 'bg-slate-500',
          badge: 'bg-slate-500/20 text-slate-400',
          card: 'border-l-slate-500'
        };
    }
  };

  const formatTime = (ts) => {
    if (!ts) return null;
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString(undefined, {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-2">Activity History</h1>
      <p className="text-sm text-slate-400 mb-6">All group payments & expenses — live updates</p>

      {timeline.length === 0 ? (
        <Card className="p-10 text-center text-slate-400">
          <div className="text-4xl mb-3">📋</div>
          <p className="font-medium">No activity yet</p>
          <p className="text-xs mt-1">Payments and expenses will appear here in real-time.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {timeline.map(item => {
            const cfg = getStatusConfig(item.status);
            const isMe = item.memberId === user?.uid;

            return (
              <div
                key={item.id}
                className={`glass rounded-xl p-4 border-l-4 ${cfg.card} flex items-start justify-between gap-3`}
              >
                {/* Avatar */}
                <div className={`mt-0.5 w-8 h-8 rounded-full ${cfg.dot} bg-opacity-30 border-2 ${cfg.dot.replace('bg-', 'border-')} flex items-center justify-center flex-shrink-0 text-sm font-bold text-white`}>
                  {item.memberName.charAt(0).toUpperCase()}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm">
                      {item.memberName}
                      {isMe && <span className="text-xs text-slate-400 ml-1">(You)</span>}
                    </p>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${cfg.badge}`}>
                      {cfg.label}
                    </span>
                  </div>

                  {item.type === 'expense' ? (
                    <p className="text-xs text-slate-400 mt-0.5">
                      Expense: {item.title}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 mt-0.5">
                      Contribution • Cycle: {item.cycleDate}
                    </p>
                  )}

                  {/* Timestamps */}
                  {item.status === 'claimed' && item.claimedAt && (
                    <p className="text-[10px] text-slate-500 mt-1">
                      Raised: {formatTime(item.claimedAt)}
                    </p>
                  )}
                  {item.status === 'verified' && item.verifiedAt && (
                    <p className="text-[10px] text-slate-500 mt-1">
                      Verified: {formatTime(item.verifiedAt)}
                    </p>
                  )}
                </div>

                {/* Amount */}
                <div className="text-right flex-shrink-0">
                  <p className={`font-bold text-base ${item.type === 'expense' ? 'text-rose-400' : item.status === 'verified' ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {item.type === 'expense' ? '-' : '+'}₹{item.amount}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
