import { useEffect, useState } from "react";
import { TrendingUp, Users, Clock, BarChart3, AlertTriangle, AlertOctagon, Timer } from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { StudentListPanel, type PanelType, type StudentRow } from "./StudentListPanel";
import type { Student } from "./AttendanceView";
import { api } from "../../lib/api";

interface AnalyticsViewProps {
  classroomId: string;
  students: Student[];
}

interface Summary {
  attendanceRate: number;
  attendanceRateChange: number;
  totalStudents: number;
  lateArrivals: number;
  avgStudentsPerSession: number;
  atRiskCount: number;
  consecutiveAbsences: number;
  checkInVelocityMedian: number;
}

type Trends = {
  attendanceTrend: Array<{ date: string; rate: number }>;
  sessionComparison: Array<{ session: string; attended: number; total: number }>;
};

export function AnalyticsView({ classroomId, students }: AnalyticsViewProps) {
  const [activePanel, setActivePanel] = useState<PanelType>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [trends, setTrends] = useState<Trends>({ attendanceTrend: [], sessionComparison: [] });
  const [panelRows, setPanelRows] = useState<Record<Exclude<PanelType, null>, StudentRow[]>>({
    total: [],
    late: [],
    atRisk: [],
    consecutive: [],
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!classroomId) return;
    Promise.all([
      api<Summary>(`/api/classrooms/${classroomId}/analytics/summary`),
      api<Trends>(`/api/classrooms/${classroomId}/analytics/trends?range=30d`),
    ])
      .then(([s, t]) => { setSummary(s); setTrends(t); })
      .catch((err) => setError(err instanceof Error ? err.message : "Analytics load failed"));
  }, [classroomId, students.length]);

  useEffect(() => {
    if (!activePanel || !classroomId) return;
    const filter = activePanel === "atRisk" ? "atRisk" : activePanel;
    api<{ students: Array<{ id: string; name: string; studentId: string; meta: string; badge: string; cumulativeRate: number }> }>(
      `/api/classrooms/${classroomId}/analytics/students?filter=${filter}`,
    )
      .then((res) => {
        const rows = res.students.map((s) => ({
          ...s,
          metaColor: activePanel === "late" ? "text-orange-600" : activePanel === "total" && s.cumulativeRate >= 85 ? "text-emerald-600" : activePanel === "total" ? "text-slate-600" : "text-red-600",
          badgeColor: activePanel === "late" ? "bg-orange-100 text-orange-700" : activePanel === "total" && s.badge === "Excellent" ? "bg-emerald-100 text-emerald-700" : activePanel === "total" && s.badge === "Good" ? "bg-slate-100 text-slate-600" : "bg-red-100 text-red-700",
        }));
        setPanelRows((prev) => ({ ...prev, [activePanel]: rows }));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Student analytics load failed"));
  }, [activePanel, classroomId]);

  const cards = [
    { icon: TrendingUp, label: "Attendance Rate", value: `${summary?.attendanceRate ?? 0}%`, change: `${summary && summary.attendanceRateChange >= 0 ? "+" : ""}${summary?.attendanceRateChange ?? 0}%`, panelType: null as PanelType },
    { icon: Users, label: "Total Students", value: `${summary?.totalStudents ?? 0}`, sub: "Active enrollments", panelType: "total" as PanelType },
    { icon: Clock, label: "Late Arrivals", value: `${summary?.lateArrivals ?? 0}`, sub: "Latest session", panelType: "late" as PanelType },
    { icon: BarChart3, label: "Avg. Session", value: `${summary?.avgStudentsPerSession ?? 0}`, sub: "Students per session", panelType: null as PanelType },
    { icon: AlertTriangle, label: "At-Risk Students", value: `${summary?.atRiskCount ?? 0}`, sub: "<75% cumulative", isAlert: true, panelType: "atRisk" as PanelType },
    { icon: AlertOctagon, label: "Consecutive Absences", value: `${summary?.consecutiveAbsences ?? 0}`, sub: "2+ sessions missed", isAlert: true, panelType: "consecutive" as PanelType },
    { icon: Timer, label: "Check-In Velocity", value: `${summary?.checkInVelocityMedian ?? 0}s`, sub: "Median time to check in", panelType: null as PanelType },
  ];

  const tooltipStyle = { backgroundColor: "white", border: "1px solid #e2e8f0", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", fontSize: "12px" };

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-red-600">{error}</p>}
      <StudentListPanel
        type={activePanel}
        onClose={() => setActivePanel(null)}
        lateStudents={panelRows.late}
        totalStudents={panelRows.total}
        atRiskStudents={panelRows.atRisk}
        consecutiveStudents={panelRows.consecutive}
      />

      <div>
        <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Overview</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {cards.slice(0, 4).map((card) => (
            <div
              key={card.label}
              onClick={() => card.panelType && setActivePanel(card.panelType)}
              className={`bg-white border rounded-xl p-5 transition-all duration-150 ${card.isAlert ? "border-red-200" : "border-slate-200"} ${card.panelType ? "cursor-pointer hover:border-slate-400 hover:shadow-sm group" : ""}`}
            >
              <div className="flex items-center justify-between mb-3">
                <card.icon className={`w-4 h-4 ${card.isAlert ? "text-red-400" : "text-slate-400"}`} strokeWidth={1.5} />
                {card.change && <span className="text-xs text-green-600 font-medium">{card.change}</span>}
              </div>
              <p className={`font-semibold mb-1 ${card.isAlert ? "text-red-700" : "text-slate-900"}`} style={{ fontSize: "1.75rem", lineHeight: 1 }}>{card.value}</p>
              <p className={`text-xs ${card.isAlert ? "text-red-500" : "text-slate-500"}`}>{card.label}</p>
              {card.sub && <p className="text-xs text-slate-400 mt-0.5">{card.sub}</p>}
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Session Intelligence</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {cards.slice(4, 7).map((card) => (
            <div
              key={card.label}
              onClick={() => card.panelType && setActivePanel(card.panelType)}
              className={`bg-white border rounded-xl p-5 transition-all duration-150 ${card.isAlert ? "border-red-200" : "border-slate-200"} ${card.panelType ? "cursor-pointer hover:border-slate-400 hover:shadow-sm group" : ""}`}
            >
              <div className="flex items-center justify-between mb-3">
                <card.icon className={`w-4 h-4 ${card.isAlert ? "text-red-400" : "text-slate-400"}`} strokeWidth={1.5} />
              </div>
              <p className={`font-semibold mb-1 ${card.isAlert ? "text-red-700" : "text-slate-900"}`} style={{ fontSize: "1.75rem", lineHeight: 1 }}>{card.value}</p>
              <p className={`text-xs ${card.isAlert ? "text-red-500" : "text-slate-500"}`}>{card.label}</p>
              {card.sub && <p className="text-xs text-slate-400 mt-0.5">{card.sub}</p>}
            </div>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <p className="text-xs text-slate-400 tracking-widest uppercase mb-1">Trend</p>
          <h3 className="font-semibold text-slate-900 mb-6" style={{ fontSize: "1rem" }}>Attendance Rate</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trends.attendanceTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="rate" stroke="#0f172a" strokeWidth={2} dot={{ fill: "#0f172a", r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <p className="text-xs text-slate-400 tracking-widest uppercase mb-1">Comparison</p>
          <h3 className="font-semibold text-slate-900 mb-6" style={{ fontSize: "1rem" }}>Weekly Sessions</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={trends.sessionComparison} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="session" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="attended" fill="#0f172a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="total" fill="#64748b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
