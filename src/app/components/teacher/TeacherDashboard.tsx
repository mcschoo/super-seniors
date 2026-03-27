import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { AttendanceView, type Student } from "./AttendanceView";
import { AnalyticsView } from "./AnalyticsView";
import { CodeDisplay } from "./CodeDisplay";

type Tab = "attendance" | "code" | "analytics";

interface TeacherDashboardProps {
  classroomName: string;
  registeredStudents: Array<{ id: string; name: string; studentId: string }>;
  startTime: string;
}

const generateRandomSequence = (): number[] => {
  const numbers = Array.from({ length: 9 }, (_, i) => i);
  const selected: number[] = [];
  while (selected.length < 3) {
    const idx = Math.floor(Math.random() * numbers.length);
    selected.push(numbers[idx]);
    numbers.splice(idx, 1);
  }
  return selected;
};

export function TeacherDashboard({ classroomName, registeredStudents, startTime }: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>("code");
  const [codeSequence, setCodeSequence] = useState<number[]>(() => generateRandomSequence());
  const navigate = useNavigate();

  const [students, setStudents] = useState<Student[]>(() =>
    registeredStudents.map((s) => ({ ...s, status: "not-attending" as const }))
  );

  useEffect(() => {
    const t1 = setTimeout(() => {
      setStudents((prev) =>
        prev.map((s) => s.id === "2" ? { ...s, status: "attending", timestamp: new Date().toLocaleTimeString() } : s)
      );
    }, 3000);
    const t2 = setTimeout(() => {
      setStudents((prev) =>
        prev.map((s) => s.id === "4" ? { ...s, status: "attending", timestamp: new Date().toLocaleTimeString() } : s)
      );
    }, 5000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  const handleStatusChange = (studentId: string, newStatus: "attending" | "not-attending") => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? { ...s, status: newStatus, timestamp: newStatus === "attending" ? new Date().toLocaleTimeString() : undefined }
          : s
      )
    );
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
              onClick={() => navigate("/")}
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
        {activeTab === "attendance" && (
          <AttendanceView students={students} onStatusChange={handleStatusChange} />
        )}
        {activeTab === "code" && (
          <CodeDisplay codeSequence={codeSequence} onRegenerateCode={() => setCodeSequence(generateRandomSequence())} />
        )}
        {activeTab === "analytics" && <AnalyticsView students={students} />}
      </div>
    </div>
  );
}
