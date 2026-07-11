import React, { useState } from 'react';
import { useCalendarData } from '../hooks/useCalendarData';
import Card from '../components/ui/Card';

export default function CalendarPage() {
  const { cycleStatuses, groupSettings, loading } = useCalendarData();
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-11

  // Days in month
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // First day of month (0 = Sunday)
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long' });
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Generate calendar grid
  const days = [];
  // Empty slots before first day
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  // Actual days
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  // Get color for a specific day
  const getDayColor = (day) => {
    if (!day) return '';
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const status = cycleStatuses[dateStr];

    if (status === 'green')    return 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400 ring-1 ring-emerald-500/30';
    if (status === 'yellow')   return 'bg-amber-500/20 border-amber-500/50 text-amber-400 ring-1 ring-amber-500/30';
    if (status === 'red')      return 'bg-rose-500/20 border-rose-500/50 text-rose-400 ring-1 ring-rose-500/30';
    if (status === 'upcoming') return 'bg-white/5 border-white/20 text-slate-300';

    // Due dates with no data at all
    const dueDates = groupSettings?.dueDates || [5, 20];
    if (dueDates.includes(day)) return 'bg-white/5 border-white/20 text-slate-300';

    return 'border-transparent text-slate-500';
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-white">
        <div className="spinner mx-auto mb-4" style={{ width: 32, height: 32 }} />
        <p className="text-slate-400">Loading Calendar...</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh p-6 text-white max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-6">Contribution Calendar</h1>

      <Card className="mb-6 p-4">
        {/* Calendar Header */}
        <div className="flex justify-between items-center mb-6">
          <button onClick={handlePrevMonth} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-lg font-semibold">{monthName} {year}</h2>
          <button onClick={handleNextMonth} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Weekdays */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {weekDays.map(day => (
            <div key={day} className="text-center text-xs font-medium text-slate-500 uppercase tracking-wider">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-2">
          {days.map((day, index) => (
            <div 
              key={index} 
              className={`aspect-square flex items-center justify-center rounded-lg border ${getDayColor(day)} transition-colors`}
            >
              {day && <span className="text-sm font-medium">{day}</span>}
            </div>
          ))}
        </div>
      </Card>

      {/* Legend */}
      <h3 className="text-lg font-bold mb-3">Status Legend</h3>
      <Card className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/50"></div>
          <span className="text-sm text-slate-300">All Paid (Complete)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded-full bg-amber-500/20 border border-amber-500/50"></div>
          <span className="text-sm text-slate-300">Pending (Due Today / Future)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded-full bg-rose-500/20 border border-rose-500/50"></div>
          <span className="text-sm text-slate-300">Overdue (Someone missed payment)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded-full bg-white/5 border border-white/20"></div>
          <span className="text-sm text-slate-300">Upcoming Due Date</span>
        </div>
      </Card>
    </div>
  );
}
