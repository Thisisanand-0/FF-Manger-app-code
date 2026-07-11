import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useDashboardData } from '../hooks/useDashboardData';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';

export default function MembersDirectory() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const { users, contributions, groupSettings, currentCycleStr, loading } = useDashboardData();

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

  // Calculate aggregated stats for each user
  const memberStats = Object.values(users).map(user => {
    const userContributions = contributions.filter(c => c.memberId === user.id);
    
    // Total amount paid
    const totalPaid = userContributions
      .filter(c => c.status === 'verified')
      .reduce((sum, c) => sum + (c.amount || 0), 0);
      
    // Last payment date
    const verifiedContributions = userContributions
      .filter(c => c.status === 'verified' && c.verifiedAt)
      .sort((a, b) => {
        const timeA = a.verifiedAt?.toMillis ? a.verifiedAt.toMillis() : 0;
        const timeB = b.verifiedAt?.toMillis ? b.verifiedAt.toMillis() : 0;
        return timeB - timeA; // Descending
      });
    
    const lastPaymentDate = verifiedContributions.length > 0 && verifiedContributions[0].verifiedAt 
      ? new Date(verifiedContributions[0].verifiedAt.toDate()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'No payments yet';

    // Current cycle status
    const currentContrib = userContributions.find(c => c.cycleDate === currentCycleStr);
    let cycleStatus = 'Not Started';
    let cycleBadge = 'default';
    if (currentContrib) {
      if (currentContrib.status === 'unpaid') { cycleStatus = 'Unpaid'; cycleBadge = 'danger'; }
      if (currentContrib.status === 'claimed') { cycleStatus = 'Pending'; cycleBadge = 'warning'; }
      if (currentContrib.status === 'verified') { cycleStatus = 'Verified'; cycleBadge = 'success'; }
    }

    return {
      ...user,
      totalPaid,
      lastPaymentDate,
      cycleStatus,
      cycleBadge,
      role: user.id === groupSettings?.adminId ? 'Admin' : 'Member',
    };
  });

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold">Members Directory</h1>
      </div>
      
      <p className="text-sm text-slate-400 mb-6">View and manage all members in the group.</p>

      <div className="flex flex-col gap-4">
        {memberStats.map(member => (
          <Card 
            key={member.id} 
            padding="p-0" 
            className="overflow-hidden cursor-pointer hover:border-indigo-500/50 transition-colors"
            onClick={() => navigate(`/members/${member.id}`)}
          >
            <div className="p-4 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center font-bold text-lg text-slate-300">
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="font-semibold text-lg">{member.name}</h2>
                    <p className="text-xs text-slate-400">ID: {member.id.substring(0, 8)}... • {member.role}</p>
                  </div>
                </div>
                <Badge variant={member.cycleBadge}>{member.cycleStatus}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
                <div>
                  <p className="text-xs text-slate-400 mb-1">Total Paid</p>
                  <p className="font-semibold text-emerald-400">₹{member.totalPaid}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Last Payment</p>
                  <p className="font-medium text-sm">{member.lastPaymentDate}</p>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
