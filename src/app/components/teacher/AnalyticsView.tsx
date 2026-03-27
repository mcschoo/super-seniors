import { useState } from "react";
import { TrendingUp, Users, Clock, BarChart3, AlertTriangle, AlertOctagon, Timer } from "lucide-react";
import { motion } from "motion/react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { StudentListPanel, type PanelType, type StudentRow } from "./StudentListPanel";
import type { Student } from "./AttendanceView";

const attendanceTrend = [
  { date: "Mar 18", rate: 85 },
  { date: "Mar 19", rate: 92 },
  { date: "Mar 20", rate: 88 },
  { date: "Mar 21", rate: 95 },
  { date: "Mar 22", rate: 90 },
  { date: "Mar 25", rate: 91 },
];

const sessionComparison = [
  { session: "Week 1", attended: 24, total: 30 },
  { session: "Week 2", attended: 27, total: 30 },
  { session: "Week 3", attended: 26, total: 30 },
  { session: "Week 4", attended: 28, total: 30 },
];

function mockRate(id: string): number { return 60 + (parseInt(id) * 7) % 30; }
function lateMinutes(id: string): number { return 5 + (parseInt(id) * 3) % 15; }
function consecutiveMissed(id: string): number { return 2 + parseInt(id) % 3; }
const LAST_SEEN = ["Mar 15", "Mar 17", "Mar 18", "Mar 19", "Mar 20", "Mar 21"];
function lastSeen(id: string): string { return LAST_SEEN[parseInt(id) % LAST_SEEN.length]; }

function buildTotalRows(students: Student[]): StudentRow[] {
  return students.map((s) => {
    const rate = mockRate(s.id);
    const isAtRisk = rate < 75;
    return {
      id: s.id, name: s.name, studentId: s.studentId ?? s.id,
      meta: `${rate}%`,
      metaColor: isAtRisk ? "text-red-600" : rate >= 85 ? "text-emerald-600" : "text-slate-600",
      badge: isAtRisk ? "At-Risk" : rate >= 85 ? "Excellent" : "Good",
      badgeColor: isAtRisk ? "bg-red-100 text-red-700" : rate >= 85 ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600",
    };
  });
}
function buildLateRows(students: Student[]): StudentRow[] {
  return students
    .filter((s) => s.status === "attending" && parseInt(s.id) % 2 === 0)
    .map((s) => {
      const mins = lateMinutes(s.id);
      return {
        id: s.id, name: s.name, studentId: s.studentId ?? s.id,
        meta: `+${mins} min`,
        metaColor: mins >= 12 ? "text-red-600" : "text-orange-600",
        badge: `${mins} min late`,
        badgeColor: mins >= 12 ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700",
      };
    });
}
function buildAtRiskRows(students: Student[]): StudentRow[] {
  return students.filter((s) => mockRate(s.id) < 75).map((s) => {
    const rate = mockRate(s.id);
    return {
      id: s.id, name: s.name, studentId: s.studentId ?? s.id,
      meta: `${rate}%`,
      metaColor: rate < 65 ? "text-red-700" : "text-red-600",
      badge: `${75 - rate}% below threshold`,
      badgeColor: "bg-red-100 text-red-700",
    };
  });
}
function buildConsecutiveRows(students: Student[]): StudentRow[] {
  return students.filter((s) => mockRate(s.id) < 70).map((s) => {
    const missed = consecutiveMissed(s.id);
    return {
      id: s.id, name: s.name, studentId: s.studentId ?? s.id,
      meta: `${missed} in a row`,
      metaColor: missed >= 4 ? "text-red-700" : "text-red-600",
      badge: `Last seen ${lastSeen(s.id)}`,
      badgeColor: "bg-red-100 text-red-700",
    };
  });
}

interface AnalyticsViewProps {
  students: Student[];
}

export function AnalyticsView({ students }: AnalyticsViewProps) {
  const [activePanel, setActivePanel] = useState<PanelType>(null);

  const totalRows       = buildTotalRows(students);
  const lateRows        = buildLateRows(students);
  const atRiskRows      = buildAtRiskRows(students);
  const consecutiveRows = buildConsecutiveRows(students);

  // ── Summary cards ──────────────────────────────────────────────────────────
  type CardDef = {
    icon: React.ElementType;
    label: string;
    value: string;
    sub?: string;
    change?: string;
    isAlert?: boolean;
    panelType: PanelType;
  };

  const cards: CardDef[] = [
    { icon: TrendingUp,    label: "Attendance Rate",      value: "91%",                      change: "+3.2%",                     panelType: null },
    { icon: Users,         label: "Total Students",        value: `${totalRows.length}`,       sub: "Active enrollments",           panelType: "total" },
    { icon: Clock,         label: "Late Arrivals",         value: `${lateRows.length}`,        sub: "This session",                 panelType: "late" },
    { icon: BarChart3,     label: "Avg. Session",          value: "27",                        sub: "Students per session",         panelType: null },
    { icon: AlertTriangle, label: "At-Risk Students",      value: `${atRiskRows.length}`,      sub: "<75% cumulative",  isAlert: true, panelType: "atRisk" },
    { icon: AlertOctagon,  label: "Consecutive Absences",  value: `${consecutiveRows.length}`, sub: "2+ sessions missed", isAlert: true, panelType: "consecutive" },
    { icon: Timer,         label: "Check-In Velocity",     value: "2.3 min",                   sub: "Median time to check in",      panelType: null },
  ];

  const tooltipStyle = {
    backgroundColor: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      <StudentListPanel
        type={activePanel}
        onClose={() => setActivePanel(null)}
        lateStudents={lateRows}
        totalStudents={totalRows}
        atRiskStudents={atRiskRows}
        consecutiveStudents={consecutiveRows}
      />

      {/* ── Overview (first) ──────────────────────────────────────────────── */}
      <div>
        <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Overview</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {cards.slice(0, 4).map((card) => {
            const clickable = card.panelType !== null;
            return (
              <div
                key={card.label}
                onClick={() => clickable && setActivePanel(card.panelType)}
                className={`bg-white border rounded-xl p-5 transition-all duration-150 ${
                  card.isAlert ? "border-red-200" : "border-slate-200"
                } ${clickable ? "cursor-pointer hover:border-slate-400 hover:shadow-sm group" : ""}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <card.icon
                    className={`w-4 h-4 ${card.isAlert ? "text-red-400" : "text-slate-400"}`}
                    strokeWidth={1.5}
                  />
                  {card.change && (
                    <span className="text-xs text-green-600 font-medium">{card.change}</span>
                  )}
                  {clickable && !card.change && (
                    <span className="text-xs text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity">View →</span>
                  )}
                </div>
                <p
                  className={`font-semibold mb-1 ${card.isAlert ? "text-red-700" : "text-slate-900"}`}
                  style={{ fontSize: "1.75rem", lineHeight: 1 }}
                >
                  {card.value}
                </p>
                <p className={`text-xs ${card.isAlert ? "text-red-500" : "text-slate-500"}`}>{card.label}</p>
                {card.sub && <p className="text-xs text-slate-400 mt-0.5">{card.sub}</p>}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Session Intelligence (second) ─────────────────────────────────── */}
      <div>
        <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Session Intelligence</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {cards.slice(4, 7).map((card) => {
            const clickable = card.panelType !== null;
            return (
              <div
                key={card.label}
                onClick={() => clickable && setActivePanel(card.panelType)}
                className={`bg-white border rounded-xl p-5 transition-all duration-150 ${
                  card.isAlert ? "border-red-200" : "border-slate-200"
                } ${clickable ? "cursor-pointer hover:border-slate-400 hover:shadow-sm group" : ""}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <card.icon
                    className={`w-4 h-4 ${card.isAlert ? "text-red-400" : "text-slate-400"}`}
                    strokeWidth={1.5}
                  />
                  {card.change && (
                    <span className="text-xs text-green-600 font-medium">{card.change}</span>
                  )}
                  {clickable && !card.change && (
                    <span className="text-xs text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity">View →</span>
                  )}
                </div>
                <p
                  className={`font-semibold mb-1 ${card.isAlert ? "text-red-700" : "text-slate-900"}`}
                  style={{ fontSize: "1.75rem", lineHeight: 1 }}
                >
                  {card.value}
                </p>
                <p className={`text-xs ${card.isAlert ? "text-red-500" : "text-slate-500"}`}>{card.label}</p>
                {card.sub && (
                  <p className="text-xs text-slate-400 mt-0.5">{card.sub}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Charts ────────────────────────────────────────────────────────── */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <p className="text-xs text-slate-400 tracking-widest uppercase mb-1">Trend</p>
          <h3 className="font-semibold text-slate-900 mb-6" style={{ fontSize: "1rem" }}>
            Attendance Rate
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={attendanceTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} domain={[70, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="rate" stroke="#0f172a" strokeWidth={2} dot={{ fill: "#0f172a", r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <p className="text-xs text-slate-400 tracking-widest uppercase mb-1">Comparison</p>
          <h3 className="font-semibold text-slate-900 mb-6" style={{ fontSize: "1rem" }}>
            Weekly Sessions
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={sessionComparison} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="session" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 32]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="attended" fill="#0f172a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="total" fill="#64748b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-5 mt-3">
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-slate-900" />
              <span className="text-xs text-slate-500">Attended</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-sm bg-slate-500" />
              <span className="text-xs text-slate-500">Total Capacity</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}