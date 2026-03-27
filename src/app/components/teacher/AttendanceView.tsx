import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { Users, UserCheck, UserX } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { StudentRow } from "./StudentRow";
import { DropZone } from "./DropZone";

export interface Student {
  id: string;
  name: string;
  studentId?: string;
  status: "attending" | "not-attending";
  timestamp?: string;
}

interface AttendanceViewProps {
  students: Student[];
  onStatusChange: (studentId: string, newStatus: "attending" | "not-attending") => void;
}

export function AttendanceView({ students, onStatusChange }: AttendanceViewProps) {
  const attendingStudents = students.filter((s) => s.status === "attending");
  const notAttendingStudents = students.filter((s) => s.status === "not-attending");

  const stats = [
    { icon: Users,     label: "Total",       value: students.length,             accent: "text-slate-900" },
    { icon: UserCheck, label: "Present",      value: attendingStudents.length,    accent: "text-green-600" },
    { icon: UserX,     label: "Absent",       value: notAttendingStudents.length, accent: "text-slate-500" },
  ];

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="space-y-6">
        {/* Stats bar */}
        <div className="grid grid-cols-3 gap-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4"
            >
              <stat.icon className={`w-5 h-5 ${stat.accent} shrink-0`} strokeWidth={1.5} />
              <div>
                <p className={`text-2xl font-semibold ${stat.accent}`} style={{ lineHeight: 1 }}>
                  {stat.value}
                </p>
                <p className="text-xs text-slate-400 mt-1">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Columns */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Present */}
          <DropZone targetStatus="attending" onDrop={onStatusChange}>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-3">
                <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Present <span className="text-slate-400 font-normal ml-1">{attendingStudents.length}</span>
                </h2>
              </div>
              <div className="p-3 space-y-1 min-h-[340px]">
                <AnimatePresence mode="popLayout">
                  {attendingStudents.map((student) => (
                    <StudentRow key={student.id} student={student} />
                  ))}
                </AnimatePresence>
                {attendingStudents.length === 0 && (
                  <div className="flex items-center justify-center h-[280px] text-sm text-slate-300">
                    No students present yet
                  </div>
                )}
              </div>
            </div>
          </DropZone>

          {/* Absent */}
          <DropZone targetStatus="not-attending" onDrop={onStatusChange}>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-3">
                <span className="inline-block w-2 h-2 rounded-full bg-slate-300" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Absent <span className="text-slate-400 font-normal ml-1">{notAttendingStudents.length}</span>
                </h2>
              </div>
              <div className="p-3 space-y-1 min-h-[340px]">
                <AnimatePresence mode="popLayout">
                  {notAttendingStudents.map((student) => (
                    <StudentRow key={student.id} student={student} />
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </DropZone>
        </div>

        <p className="text-xs text-slate-400 text-center">Drag students between columns to update status</p>
      </div>
    </DndProvider>
  );
}
