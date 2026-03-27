import { useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Clock, Users, AlertTriangle, AlertOctagon, UserCheck } from "lucide-react";

export type PanelType = "late" | "total" | "atRisk" | "consecutive" | null;

export interface StudentRow {
  id: string;
  name: string;
  studentId: string;
  meta?: string;
  metaColor?: string;
  badge?: string;
  badgeColor?: string;
}

interface VisualConfig {
  title: string;
  subtitle: string;
  Icon: React.ElementType;
  accentColor: string;
  iconBg: string;
  iconColor: string;
  columnHeader: string;
}

const VISUAL_CONFIGS: Record<Exclude<PanelType, null>, VisualConfig> = {
  late: {
    title: "Late Arrivals",
    subtitle: "Students who checked in after class start this session",
    Icon: Clock,
    accentColor: "bg-orange-600",
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    columnHeader: "Arrival",
  },
  total: {
    title: "Total Students",
    subtitle: "All students currently enrolled in this classroom",
    Icon: Users,
    accentColor: "bg-emerald-600",
    iconBg: "bg-emerald-100",
    iconColor: "text-emerald-600",
    columnHeader: "Cumulative Rate",
  },
  atRisk: {
    title: "At-Risk Students",
    subtitle: "Students with cumulative attendance below 75%",
    Icon: AlertTriangle,
    accentColor: "bg-red-600",
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    columnHeader: "Attendance Rate",
  },
  consecutive: {
    title: "Consecutive Absences",
    subtitle: "Students who have missed 2 or more sessions in a row",
    Icon: AlertOctagon,
    accentColor: "bg-red-700",
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    columnHeader: "Absences in a Row",
  },
};

interface StudentListPanelProps {
  type: PanelType;
  onClose: () => void;
  lateStudents: StudentRow[];
  totalStudents: StudentRow[];
  atRiskStudents: StudentRow[];
  consecutiveStudents: StudentRow[];
}

export function StudentListPanel({
  type,
  onClose,
  lateStudents,
  totalStudents,
  atRiskStudents,
  consecutiveStudents,
}: StudentListPanelProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const config = type ? VISUAL_CONFIGS[type] : null;
  const students =
    type === "late"       ? lateStudents
    : type === "total"    ? totalStudents
    : type === "atRisk"   ? atRiskStudents
    : type === "consecutive" ? consecutiveStudents
    : [];

  return (
    <AnimatePresence>
      {type && config && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/20"
          />

          {/* Panel */}
          <motion.div
            key="panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.24, ease: [0.32, 0, 0.2, 1] }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-sm bg-white border-l border-slate-200 flex flex-col"
          >
            {/* Header */}
            <div className="border-b border-slate-200 px-6 py-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-slate-400 tracking-widest uppercase mb-1">
                    {config.columnHeader}
                  </p>
                  <h2 className="text-slate-900" style={{ fontSize: "1.1rem", fontWeight: 600 }}>
                    {config.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-snug max-w-[200px]">
                    {config.subtitle}
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors mt-0.5"
                >
                  <X className="w-4 h-4 text-slate-500" />
                </button>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-500">
                  {students.length} student{students.length !== 1 ? "s" : ""}
                </span>
              </div>
            </div>

            {/* Column labels */}
            <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-400 uppercase tracking-wider">Name</span>
              <span className="text-xs text-slate-400 uppercase tracking-wider">{config.columnHeader}</span>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {students.length === 0 ? (
                <div className="py-16 text-center">
                  <config.Icon className="w-6 h-6 mx-auto mb-3 text-slate-200" strokeWidth={1.5} />
                  <p className="text-sm text-slate-400">No students in this category</p>
                </div>
              ) : (
                students.map((student, i) => (
                  <motion.div
                    key={student.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${config.iconBg}`}>
                        <span className={`text-xs font-semibold ${config.iconColor}`}>
                          {student.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{student.name}</p>
                        <p className="text-xs text-slate-400">{student.studentId}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {student.meta && (
                        <span className={`text-sm font-semibold ${student.metaColor}`}>{student.meta}</span>
                      )}
                      {student.badge && (
                        <span className={`text-xs px-2 py-0.5 rounded font-medium ${student.badgeColor}`}>
                          {student.badge}
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100">
              <p className="text-xs text-slate-300 text-center">Current session · click outside or press Esc to close</p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}