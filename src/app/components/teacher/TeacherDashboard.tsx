import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { useNavigate } from "react-router";
import { io } from "socket.io-client";
import { AttendanceView, type Student } from "./AttendanceView";
import { AnalyticsView } from "./AnalyticsView";
import { CodeDisplay } from "./CodeDisplay";
import { api, API_BASE } from "../../lib/api";

type Tab = "attendance" | "code" | "analytics";

interface TeacherDashboardProps {
  sessionId: string;
  classroomId: string;
  classroomName: string;
  registeredStudents: Array<{ id: string; name: string; studentId: string }>;
  startTime: string;
}

export function TeacherDashboard({ sessionId, classroomId, classroomName, registeredStudents, startTime }: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>("code");
  const [codeSequence, setCodeSequence] = useState<number[]>([]);
  const [codeExpiresAt, setCodeExpiresAt] = useState<string | null>(null);
  const navigate = useNavigate();

  const [students, setStudents] = useState<Student[]>(() =>
    registeredStudents.map((s) => ({ ...s, status: "not-attending" as const }))
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    api<{ students: Array<{ id: string; name: string; studentId: string; status: "attending" | "not-attending"; timestamp?: string }> }>(`/api/sessions/${sessionId}/attendance`)
      .then((res) => setStudents(res.students))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load attendance"));
    api<{ codeSequence: number[]; expiresAt: string }>(`/api/sessions/${sessionId}/code`)
      .then((res) => { setCodeSequence(res.codeSequence); setCodeExpiresAt(res.expiresAt); })
      .catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || !sessionId) return;
    const s = io(API_BASE, { path: "/ws", auth: { token }, transports: ["websocket"] });
    s.on("connect", () => s.emit("session:join", { sessionId }));
    s.on("attendance:update", (p: { id: string; name: string; studentId?: string; status: "attending" | "not-attending"; timestamp?: string }) => {
      setStudents((prev) => {
        const exists = prev.some((x) => x.id === p.id);
        if (!exists) return [...prev, { id: p.id, name: p.name, studentId: p.studentId, status: p.status, timestamp: p.timestamp }];
        return prev.map((x) => x.id === p.id ? { ...x, status: p.status, timestamp: p.timestamp } : x);
      });
    });
    s.on("code:regenerated", (p: { codeSequence: number[]; expiresAt: string }) => {
      setCodeSequence(p.codeSequence);
      setCodeExpiresAt(p.expiresAt);
    });
    return () => {
      s.emit("session:leave", { sessionId });
      s.disconnect();
    };
  }, [sessionId]);

  const handleStatusChange = async (studentId: string, newStatus: "attending" | "not-attending") => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? { ...s, status: newStatus, timestamp: newStatus === "attending" ? new Date().toLocaleTimeString() : undefined }
          : s
      )
    );
    try {
      await api(`/api/sessions/${sessionId}/attendance/${studentId}`, { method: "PATCH", body: JSON.stringify({ status: newStatus }) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update attendance");
    }
  };

  const regenerateCode = async () => {
    try {
      const res = await api<{ codeSequence: number[]; expiresAt: string }>(`/api/sessions/${sessionId}/code/generate`, { method: "POST" });
      setCodeSequence(res.codeSequence);
      setCodeExpiresAt(res.expiresAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to regenerate code");
    }
  };

  const handleExit = async () => {
    try {
      if (sessionId) await api(`/api/sessions/${sessionId}/beacon/stop`, { method: "POST" });
    } catch {
      // ignore stop errors on exit
    } finally {
      localStorage.removeItem("sessionId");
      localStorage.removeItem("classroomId");
      localStorage.removeItem("classroomName");
      navigate("/");
    }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "code", label: "Code Display" },
    { id: "attendance", label: "Attendance" },
    { id: "analytics", label: "Analytics" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-8 pt-8 pb-0">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1
                className="text-slate-900 tracking-tight"
                style={{ fontSize: "1.75rem", fontWeight: 600, lineHeight: 1.2 }}
              >
                {classroomName}
              </h1>
              <div className="flex items-center gap-4 mt-2">
                <span className="text-sm text-slate-500">
                  {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                </span>
                {startTime && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-sm text-slate-500">Starts {startTime}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500" />
                  <span className="text-xs text-green-600 font-medium">LIVE</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleExit}
              className="px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors"
            >
              ← Home
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-0 border-b border-slate-200 -mb-px">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-5 py-3 text-sm font-medium transition-colors border-b-2 ${
                  activeTab === tab.id
                    ? "text-slate-900 border-slate-900"
                    : "text-slate-500 border-transparent hover:text-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto w-full px-8 py-8">
        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        {activeTab === "attendance" && (
          <AttendanceView students={students} onStatusChange={handleStatusChange} />
        )}
        {activeTab === "code" && (
          <CodeDisplay
            sessionId={sessionId}
            codeSequence={codeSequence}
            expiresAt={codeExpiresAt}
            onRegenerateCode={regenerateCode}
          />
        )}
        {activeTab === "analytics" && <AnalyticsView classroomId={classroomId} students={students} />}
      </div>
    </div>
  );
}
