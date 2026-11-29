import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { CommunityStats, ImpactTrendPoint } from '../types';
import { getApiBaseUrl } from '../services/chatService';
import { TrendingUp, UtensilsCrossed, BookOpen, BarChart3, Activity } from 'lucide-react';

interface CommunityImpactChartProps {
  stats: CommunityStats;
}

type ViewMetricMode = 'daily' | 'cumulative';
type ChartKind = 'area' | 'bar';
type SeriesFilter = 'both' | 'meals' | 'homework';

const FALLBACK_SEVEN_DAYS = [
  { mealsServed: 265, homeworkSolved: 890 },
  { mealsServed: 290, homeworkSolved: 960 },
  { mealsServed: 310, homeworkSolved: 1040 },
  { mealsServed: 280, homeworkSolved: 985 },
  { mealsServed: 340, homeworkSolved: 1120 },
  { mealsServed: 365, homeworkSolved: 1215 },
  { mealsServed: 310, homeworkSolved: 1100 },
];

const BASE_MEALS_TOTAL = 14890;
const BASE_HOMEWORK_TOTAL = 52180;

function buildFallbackSevenDaySeries(): ImpactTrendPoint[] {
  const nowMs = Date.now() + 8 * 3600 * 1000;
  return FALLBACK_SEVEN_DAYS.map((item, idx) => {
    const offset = idx - 6;
    const dateKey = new Date(nowMs + offset * 86400 * 1000).toISOString().slice(0, 10);
    const [y, m, d] = dateKey.split('-').map(Number);
    const shortLabel = new Date(Date.UTC(y, (m || 1) - 1, d || 1)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    return {
      date: dateKey,
      label: offset === 0 ? `${shortLabel} (Today)` : shortLabel,
      mealsServed: item.mealsServed,
      homeworkSolved: item.homeworkSolved,
    };
  });
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: {
      label: string;
      mealsValue: number;
      homeworkValue: number;
      isToday: boolean;
    };
  }>;
  metricMode: ViewMetricMode;
}

const ImpactChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, metricMode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs border border-stone-200 rounded-2xl shadow-lg px-3.5 py-2.5 text-xs min-w-[190px]">
      <div className="font-black text-stone-900 flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-stone-100">
        <span>{row.label}</span>
        {row.isToday && (
          <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded-md">
            Live
          </span>
        )}
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-semibold text-rose-700">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            {metricMode === 'daily' ? 'Meals Served' : 'Total Meals'}
          </span>
          <span className="font-black text-stone-900">{row.mealsValue.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-semibold text-emerald-700">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            {metricMode === 'daily' ? 'Homeworks Solved' : 'Total Homeworks'}
          </span>
          <span className="font-black text-stone-900">{row.homeworkValue.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
};

export const CommunityImpactChart: React.FC<CommunityImpactChartProps> = ({ stats }) => {
  const [serverTrend, setServerTrend] = useState<ImpactTrendPoint[] | null>(null);
  const [serverAnchorTotals, setServerAnchorTotals] = useState<{ meals: number; homework: number }>({
    meals: BASE_MEALS_TOTAL,
    homework: BASE_HOMEWORK_TOTAL,
  });
  const [metricMode, setMetricMode] = useState<ViewMetricMode>('daily');
  const [chartKind, setChartKind] = useState<ChartKind>('area');
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('both');

  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/api/impact`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.dailyTrend) && data.dailyTrend.length === 7) {
          setServerTrend(data.dailyTrend);
          if (data.stats) {
            setServerAnchorTotals({
              meals: Number(data.stats.mealsServed) || BASE_MEALS_TOTAL,
              homework: Number(data.stats.homeworkSolved) || BASE_HOMEWORK_TOTAL,
            });
          }
        }
      })
      .catch(() => {
        // Offline or unreachable backend cleanly uses fallback 7-day trend + live stats
      });

    return () => {
      active = false;
    };
  }, [stats.mealsServed, stats.homeworkSolved]);

  // Synchronize live client increments onto Today's point immediately
  const chartData = useMemo(() => {
    const basePoints = serverTrend && serverTrend.length === 7 ? serverTrend : buildFallbackSevenDaySeries();

    const priorSixMeals = basePoints.slice(0, 6).reduce((acc, p) => acc + p.mealsServed, 0);
    const priorSixHomework = basePoints.slice(0, 6).reduce((acc, p) => acc + p.homeworkSolved, 0);
    const baseSevenMeals = priorSixMeals + basePoints[6].mealsServed;
    const baseSevenHomework = priorSixHomework + basePoints[6].homeworkSolved;

    const preWindowMeals = Math.max(0, serverAnchorTotals.meals - baseSevenMeals);
    const preWindowHomework = Math.max(0, serverAnchorTotals.homework - baseSevenHomework);

    const liveTodayMeals = Math.max(
      basePoints[6].mealsServed,
      stats.mealsServed - preWindowMeals - priorSixMeals
    );
    const liveTodayHomework = Math.max(
      basePoints[6].homeworkSolved,
      stats.homeworkSolved - preWindowHomework - priorSixHomework
    );

    let runningMeals = preWindowMeals;
    let runningHomework = preWindowHomework;

    return basePoints.map((point, idx) => {
      const isToday = idx === 6;
      const dailyMeals = isToday ? liveTodayMeals : point.mealsServed;
      const dailyHomework = isToday ? liveTodayHomework : point.homeworkSolved;
      runningMeals += dailyMeals;
      runningHomework += dailyHomework;

      return {
        date: point.date,
        label: point.label,
        isToday,
        dailyMeals,
        dailyHomework,
        cumulativeMeals: runningMeals,
        cumulativeHomework: runningHomework,
        mealsValue: metricMode === 'daily' ? dailyMeals : runningMeals,
        homeworkValue: metricMode === 'daily' ? dailyHomework : runningHomework,
      };
    });
  }, [serverTrend, serverAnchorTotals, stats.mealsServed, stats.homeworkSolved, metricMode]);

  const sevenDayMealsSum = useMemo(
    () => chartData.reduce((sum, item) => sum + item.dailyMeals, 0),
    [chartData]
  );
  const sevenDayHomeworkSum = useMemo(
    () => chartData.reduce((sum, item) => sum + item.dailyHomework, 0),
    [chartData]
  );

  const showMeals = seriesFilter === 'both' || seriesFilter === 'meals';
  const showHomework = seriesFilter === 'both' || seriesFilter === 'homework';

  return (
    <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      {/* Title & 7-day summary header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-black text-stone-900 font-['Fredoka',sans-serif] flex items-center gap-2">
              <TrendingUp size={19} className="text-indigo-600" />
              <span>Community Impact: Last 7 Days Trend</span>
            </h3>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
              Live Synced
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Tracks daily warm meals served alongside homeworks simplified across communities—updates live as students learn and supporters donate.
          </p>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Daily vs Cumulative Toggle */}
          <div className="inline-flex rounded-xl bg-stone-100 p-1 border border-stone-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMetricMode('daily')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                metricMode === 'daily'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Daily Activity
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('cumulative')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                metricMode === 'cumulative'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Cumulative
            </button>
          </div>

          {/* Area vs Bar Toggle */}
          <div className="inline-flex rounded-xl bg-stone-100 p-1 border border-stone-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setChartKind('area')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                chartKind === 'area'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Activity size={13} />
              <span>Trend</span>
            </button>
            <button
              type="button"
              onClick={() => setChartKind('bar')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                chartKind === 'bar'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <BarChart3 size={13} />
              <span>Bars</span>
            </button>
          </div>
        </div>
      </div>

      {/* 7-Day Highlight Metrics & Series Filter Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-50/90 border border-stone-200/80 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
              <UtensilsCrossed size={14} />
            </span>
            <div>
              <div className="text-[11px] text-stone-500 font-semibold">7-Day Meals Served</div>
              <div className="text-sm sm:text-base font-black text-stone-900 font-['Fredoka',sans-serif]">
                +{sevenDayMealsSum.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="h-7 w-px bg-stone-200 hidden sm:block" />

          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <BookOpen size={14} />
            </span>
            <div>
              <div className="text-[11px] text-stone-500 font-semibold">7-Day Homeworks Solved</div>
              <div className="text-sm sm:text-base font-black text-stone-900 font-['Fredoka',sans-serif]">
                +{sevenDayHomeworkSum.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Series Focus Filter */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setSeriesFilter('both')}
            className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
              seriesFilter === 'both'
                ? 'bg-stone-900 text-white border-stone-900'
                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
            }`}
          >
            Both Series
          </button>
          <button
            type="button"
            onClick={() => setSeriesFilter('meals')}
            className={`px-2.5 py-1 rounded-lg border transition cursor-pointer inline-flex items-center gap-1.5 ${
              seriesFilter === 'meals'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${seriesFilter === 'meals' ? 'bg-white' : 'bg-rose-500'}`} />
            Meals Served
          </button>
          <button
            type="button"
            onClick={() => setSeriesFilter('homework')}
            className={`px-2.5 py-1 rounded-lg border transition cursor-pointer inline-flex items-center gap-1.5 ${
              seriesFilter === 'homework'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${seriesFilter === 'homework' ? 'bg-white' : 'bg-emerald-500'}`} />
            Homeworks Solved
          </button>
        </div>
      </div>

      {/* Responsive Recharts Canvas */}
      <div className="w-full h-[270px] sm:h-[310px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          {chartKind === 'area' ? (
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -8, bottom: 4 }}>
              <defs>
                <linearGradient id="cslMealsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#e11d48" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#e11d48" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="cslHomeworkGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#57534e', fontWeight: 600 }}
                tickLine={false}
                axisLine={{ stroke: '#e7e5e4' }}
              />
              {showMeals && (
                <YAxis
                  yAxisId="mealsAxis"
                  orientation="left"
                  tick={{ fontSize: 11, fill: '#be123c', fontWeight: 600 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
              )}
              {showHomework && (
                <YAxis
                  yAxisId="homeworkAxis"
                  orientation={showMeals ? 'right' : 'left'}
                  tick={{ fontSize: 11, fill: '#047857', fontWeight: 600 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
              )}
              <Tooltip content={<ImpactChartTooltip metricMode={metricMode} />} />
              {showMeals && (
                <Area
                  yAxisId="mealsAxis"
                  type="monotone"
                  dataKey="mealsValue"
                  name="Meals Served"
                  stroke="#e11d48"
                  strokeWidth={2.75}
                  fill="url(#cslMealsGradient)"
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#e11d48' }}
                />
              )}
              {showHomework && (
                <Area
                  yAxisId="homeworkAxis"
                  type="monotone"
                  dataKey="homeworkValue"
                  name="Homeworks Solved"
                  stroke="#059669"
                  strokeWidth={2.75}
                  fill="url(#cslHomeworkGradient)"
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#059669' }}
                />
              )}
            </AreaChart>
          ) : (
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -8, bottom: 4 }} barGap={6}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#57534e', fontWeight: 600 }}
                tickLine={false}
                axisLine={{ stroke: '#e7e5e4' }}
              />
              {showMeals && (
                <YAxis
                  yAxisId="mealsAxis"
                  orientation="left"
                  tick={{ fontSize: 11, fill: '#be123c', fontWeight: 600 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
              )}
              {showHomework && (
                <YAxis
                  yAxisId="homeworkAxis"
                  orientation={showMeals ? 'right' : 'left'}
                  tick={{ fontSize: 11, fill: '#047857', fontWeight: 600 }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
              )}
              <Tooltip content={<ImpactChartTooltip metricMode={metricMode} />} cursor={{ fill: '#f5f5f4' }} />
              {showMeals && (
                <Bar
                  yAxisId="mealsAxis"
                  dataKey="mealsValue"
                  name="Meals Served"
                  fill="#e11d48"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {showHomework && (
                <Bar
                  yAxisId="homeworkAxis"
                  dataKey="homeworkValue"
                  name="Homeworks Solved"
                  fill="#059669"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={28}
                />
              )}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
