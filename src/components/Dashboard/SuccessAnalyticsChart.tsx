import React, { useState, useMemo } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { 
  TrendingUp, 
  Award, 
  Clock, 
  BookOpen, 
  CheckCircle2, 
  Calendar,
  Sparkles,
  Info
} from 'lucide-react';
import { useChartContainerReady } from '../../hooks/useChartContainerReady';

interface SuccessAnalyticsChartProps {
  purchasedCount: number;
  hasBooking: boolean;
  tokenBalance: number;
}

export function SuccessAnalyticsChart({ purchasedCount, hasBooking, tokenBalance }: SuccessAnalyticsChartProps) {
  const [activeChartTab, setActiveChartTab] = useState<'success' | 'engagement' | 'hours'>('success');
  const { ref: chartBoxRef, ready: chartReady } = useChartContainerReady();

  // Reactivity: compute dynamic data based on actual user states
  const successTrendData = useMemo(() => {
    // Base scores (climbing over an 8-week period)
    const baseProfileStrength = [35, 42, 48, 50, 55, 58, 62, 65];
    const baseInterviewReadiness = [30, 35, 40, 45, 48, 52, 55, 60];

    // Uplift multiplier if user has unlocked blueprints
    const blueprintUplift = purchasedCount > 0 ? 25 : 0;
    // Uplift multiplier if user has scheduled vetting sessions
    const bookingUplift = hasBooking ? 30 : 0;

    return Array.from({ length: 8 }, (_, idx) => {
      const weekNum = idx + 1;
      const profileScore = Math.min(
        100,
        baseProfileStrength[idx] + Math.round((weekNum / 8) * blueprintUplift)
      );
      const interviewScore = Math.min(
        100,
        baseInterviewReadiness[idx] + Math.round((weekNum / 8) * bookingUplift) + (purchasedCount > 0 ? 10 : 0)
      );
      const overallMatchProbability = Math.round((profileScore + interviewScore) / 2);

      return {
        name: `Week ${weekNum}`,
        'Profile Strength (ATS)': profileScore,
        'Interview Readiness': interviewScore,
        'Matching Success Rate': overallMatchProbability,
      };
    });
  }, [purchasedCount, hasBooking]);

  const engagementData = useMemo(() => {
    return [
      {
        name: 'Deloitte UK',
        'Steps Completed': purchasedCount > 0 ? 100 : 33,
        'Practice Sessions': purchasedCount > 0 ? 80 : 20,
        color: '#107A65'
      },
      {
        name: 'Stripe USA',
        'Steps Completed': purchasedCount > 1 ? 100 : 15,
        'Practice Sessions': purchasedCount > 1 ? 90 : 0,
        color: '#6366F1'
      },
      {
        name: 'DHL Ireland',
        'Steps Completed': purchasedCount > 2 ? 100 : 0,
        'Practice Sessions': purchasedCount > 2 ? 75 : 0,
        color: '#F59E0B'
      },
      {
        name: 'Clifford Chance',
        'Steps Completed': 0,
        'Practice Sessions': 0,
        color: '#EC4899'
      }
    ];
  }, [purchasedCount]);

  const hourlyData = useMemo(() => {
    const baseHours = [2, 3, 5, 4, 6, 8, 7, 9];
    return baseHours.map((hours, idx) => {
      // Add extra practice hours if user has scheduled a booking or unlocked blueprints
      const addedHours = (hasBooking ? 2 : 0) + (purchasedCount > 0 ? 1.5 : 0);
      const practiceHours = parseFloat((hours + addedHours).toFixed(1));
      const targetHours = 8; // Constant weekly study goal
      return {
        name: `Week ${idx + 1}`,
        'Practice Hours': practiceHours,
        'Target Goal': targetHours,
      };
    });
  }, [purchasedCount, hasBooking]);

  // Tooltip custom layout
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-gray-900 text-white p-3.5 rounded-xl border border-gray-800 shadow-xl text-xs font-sans">
          <p className="font-bold mb-1.5 text-gray-300">{label}</p>
          <div className="space-y-1">
            {payload.map((item: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-gray-400">{item.name}:</span>
                </div>
                <span className="font-mono font-bold text-white">
                  {item.value}
                  {activeChartTab === 'hours' ? ' hrs' : '%'}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden text-left" id="success-analytics-panel">
      {/* CARD HEADER */}
      <div className="p-6 border-b border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3.5 h-3.5" /> Performance & Match Analytics
            </span>
            <h3 className="text-base font-bold text-gray-900 tracking-tight">Vetting Readiness Dashboard</h3>
            <p className="text-xs text-gray-500 mt-1">
              Real-time modeling of your ATS optimization progress, blueprint completion index, and interview readiness.
            </p>
          </div>

          {/* Interactive Navigation Toggles */}
          <div className="flex bg-gray-100 p-1 rounded-md w-full sm:w-auto overflow-x-auto select-none">
            <button
              onClick={() => setActiveChartTab('success')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeChartTab === 'success'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Success Pathway</span>
            </button>
            <button
              onClick={() => setActiveChartTab('engagement')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeChartTab === 'engagement'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Blueprint Index</span>
            </button>
            <button
              onClick={() => setActiveChartTab('hours')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeChartTab === 'hours'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Prep Hours</span>
            </button>
          </div>
        </div>

        {/* Dynamic Key Stat indicators directly tied to user status */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-gray-50">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Matching Confidence</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-gray-900">
                {purchasedCount > 0 ? (hasBooking ? '92%' : '84%') : '54%'}
              </span>
              <span className="text-[10px] font-medium text-emerald-600">
                {purchasedCount > 0 ? '+38% Boost' : 'Baseline'}
              </span>
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Active Blueprints</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-gray-900">{purchasedCount}</span>
              <span className="text-[10px] font-medium text-gray-500">Unlocked</span>
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Vetting Consultations</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-gray-900">{hasBooking ? '1 Scheduled' : '0 Scheduled'}</span>
              <span className="text-[10px] font-medium text-indigo-600">
                {hasBooking ? 'Confirmed' : 'Action Required'}
              </span>
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">ATS Optimizer Index</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-gray-900">
                {purchasedCount > 0 ? '88/100' : '45/100'}
              </span>
              <span className="text-[10px] font-medium text-emerald-600">
                {purchasedCount > 0 ? 'Optimal' : 'Low Scan'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* GRAPH CONTAINER */}
      <div className="p-6 bg-gray-50/50">
        <div ref={chartBoxRef} className="h-64 sm:h-72 w-full min-h-[200px] min-w-0">
          {chartReady ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
            {activeChartTab === 'success' ? (
              <AreaChart data={successTrendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorMatch" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.01}/>
                  </linearGradient>
                  <linearGradient id="colorATS" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#107A65" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#107A65" stopOpacity={0.01}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis 
                  dataKey="name" 
                  tickLine={false} 
                  axisLine={false} 
                  tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 500 }} 
                />
                <YAxis 
                  domain={[0, 100]} 
                  tickLine={false} 
                  axisLine={false} 
                  tick={{ fill: '#6B7280', fontSize: 10 }} 
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="top" 
                  height={36} 
                  iconType="circle"
                  iconSize={6}
                  wrapperStyle={{ fontSize: 11, fontWeight: 500, fill: '#374151' }}
                />
                <Area 
                  type="monotone" 
                  name="Matching Success Rate" 
                  dataKey="Matching Success Rate" 
                  stroke="#4F46E5" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorMatch)" 
                />
                <Area 
                  type="monotone" 
                  name="Profile Strength (ATS)" 
                  dataKey="Profile Strength (ATS)" 
                  stroke="#107A65" 
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fillOpacity={1} 
                  fill="url(#colorATS)" 
                />
                <Area 
                  type="monotone" 
                  name="Interview Readiness" 
                  dataKey="Interview Readiness" 
                  stroke="#6366F1" 
                  strokeWidth={1.5}
                  fill="none" 
                />
              </AreaChart>
            ) : activeChartTab === 'engagement' ? (
              <BarChart data={engagementData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis 
                  dataKey="name" 
                  tickLine={false} 
                  axisLine={false} 
                  tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 500 }} 
                />
                <YAxis 
                  domain={[0, 100]} 
                  tickLine={false} 
                  axisLine={false} 
                  tick={{ fill: '#6B7280', fontSize: 10 }} 
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="top" 
                  height={36} 
                  iconType="circle"
                  iconSize={6}
                  wrapperStyle={{ fontSize: 11, fontWeight: 500, fill: '#374151' }}
                />
                <Bar 
                  dataKey="Steps Completed" 
                  name="Syllabus Progress (%)" 
                  fill="#107A65" 
                  radius={[4, 4, 0, 0]} 
                  maxBarSize={32}
                />
                <Bar 
                  dataKey="Practice Sessions" 
                  name="Case Study Mastered (%)" 
                  fill="#6366F1" 
                  radius={[4, 4, 0, 0]} 
                  maxBarSize={32}
                />
              </BarChart>
            ) : (
              <LineChart data={hourlyData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis 
                  dataKey="name" 
                  tickLine={false} 
                  axisLine={false} 
                  tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 500 }} 
                />
                <YAxis 
                  domain={[0, 14]} 
                  tickLine={false} 
                  axisLine={false} 
                  tick={{ fill: '#6B7280', fontSize: 10 }} 
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="top" 
                  height={36} 
                  iconType="circle"
                  iconSize={6}
                  wrapperStyle={{ fontSize: 11, fontWeight: 500, fill: '#374151' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="Practice Hours" 
                  name="Your Prep Hours" 
                  stroke="#4F46E5" 
                  strokeWidth={2} 
                  dot={{ r: 3 }} 
                  activeDot={{ r: 5 }} 
                />
                <Line 
                  type="monotone" 
                  dataKey="Target Goal" 
                  name="Recommended Goal" 
                  stroke="#9CA3AF" 
                  strokeWidth={1.5} 
                  strokeDasharray="5 5" 
                  dot={false} 
                />
              </LineChart>
            )}
          </ResponsiveContainer>
          ) : (
            <div className="h-full w-full flex items-center justify-center text-xs text-gray-400 font-medium">
              Loading chart…
            </div>
          )}
        </div>

        {/* Dynamic Contextual Advisory Tip */}
        <div className="mt-4 p-4 rounded-xl border border-indigo-100 bg-indigo-50/40 flex items-start gap-3">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <p className="text-xs text-indigo-900 font-medium leading-relaxed">
            {purchasedCount === 0 ? (
              <span>Your ATS profile score is currently in baseline evaluation mode. Unlocking your first verified role blueprint instantly injects proven CV formats, structural code snippets, and deal sheets, raising matching score projection to 84%.</span>
            ) : !hasBooking ? (
              <span>Your blueprint index is optimal. To bridge the remaining gap and secure a 92% perfect matching score, schedule an expert consultation via your real Google Calendar to conduct mock screening.</span>
            ) : (
              <span>Congratulations! Your matching score probability is at a peak of 92% with both optimized resume modules and confirmed vetting calendars synced successfully with Google Workspace APIs. Ready to dominate interviews!</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
