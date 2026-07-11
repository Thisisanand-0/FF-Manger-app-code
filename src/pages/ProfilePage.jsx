import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProfileData } from '../hooks/useProfileData';
import Card from '../components/ui/Card';

export default function ProfilePage() {
  // isAdmin now comes directly from AuthContext (single source of truth)
  const { user, userData, isAdmin, logout } = useAuth();
  const { contributions, loading } = useProfileData();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Failed to log out', err);
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'verified': return '✓ Verified';
      case 'claimed': return '⏳ Pending Verification';
      case 'unpaid': return '✗ Unpaid';
      default: return status;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'verified': return 'bg-emerald-500/20 text-emerald-400';
      case 'claimed': return 'bg-amber-500/20 text-amber-400';
      default: return 'bg-rose-500/20 text-rose-400';
    }
  };

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-6">Profile</h1>

      {/* User Info Card */}
      <Card className="mb-6 p-5">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-2xl font-bold uppercase shadow-lg border border-white/20">
            {userData?.name ? userData.name.charAt(0) : user?.email?.charAt(0)}
          </div>
          <div>
            <h2 className="text-xl font-bold">{userData?.name || 'User'}</h2>
            <p className="text-sm text-slate-400">{user?.email}</p>
            <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs font-medium border ${
              isAdmin
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/50'
                : 'bg-indigo-500/20 text-indigo-400 border-indigo-500/50'
            }`}>
              {isAdmin ? 'Admin' : 'Member'}
            </span>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={() => navigate('/admin')}
            className="w-full py-2.5 px-4 bg-primary-600 hover:bg-primary-500 rounded-lg text-sm font-semibold transition-colors shadow-lg mb-3"
          >
            Open Admin Panel
          </button>
        )}

        <button
          onClick={handleLogout}
          className="w-full py-2.5 px-4 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm font-semibold text-rose-400 transition-colors"
        >
          Sign Out
        </button>
      </Card>

      {/* My Contribution History */}
      <h3 className="text-lg font-bold mb-3">My History</h3>

      {loading ? (
        <div className="flex justify-center p-8">
          <div className="spinner" style={{ width: 24, height: 24 }} />
        </div>
      ) : contributions.length === 0 ? (
        <Card className="p-8 text-center text-slate-400">
          <p>You have no contributions yet.</p>
          <p className="text-xs mt-2">Tap "Verify my payment" on the Home screen to log a payment.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {contributions.map((contrib) => (
            <Card key={contrib.id} className="p-4 flex items-center justify-between">
              <div>
                <p className="font-semibold">{contrib.cycleDate}</p>
                <p className="text-sm text-slate-400">Contribution</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-lg">₹{contrib.amount}</p>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${getStatusColor(contrib.status)}`}>
                  {getStatusLabel(contrib.status)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
