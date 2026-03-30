import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Users, Plus, Trash2, CheckCircle, Building2, ChevronRight, Clock, AlertTriangle } from "lucide-react";
import { api } from "../../lib/api";

// ─── Scroll Wheel Column ────────────────────────────────────────────────────

const ITEM_H = 40;
const VISIBLE = 5;

interface WheelColumnProps {
  items: string[];
  selectedIndex: number;
  onChange: (index: number) => void;
  width?: number;
}

function WheelColumn({ items, selectedIndex, onChange, width = 64 }: WheelColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  const settling = useRef(false);

  // Scroll to selected on mount and when selectedIndex changes externally
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = selectedIndex * ITEM_H;
  }, []);

  const settle = useCallback(() => {
    const el = ref.current;
    if (!el || settling.current) return;
    settling.current = true;
    const raw = el.scrollTop / ITEM_H;
    const snapped = Math.max(0, Math.min(items.length - 1, Math.round(raw)));
    el.scrollTo({ top: snapped * ITEM_H, behavior: "smooth" });
    onChange(snapped);
    setTimeout(() => { settling.current = false; }, 300);
  }, [items.length, onChange]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, 120);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); clearTimeout(timer); };
  }, [settle]);

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: i * ITEM_H, behavior: "smooth" });
    onChange(i);
  };

  const padCount = Math.floor(VISIBLE / 2);

  return (
    <div className="relative overflow-hidden" style={{ width, height: ITEM_H * VISIBLE }}>
      {/* Top fade */}
      <div className="absolute inset-x-0 top-0 z-10 pointer-events-none" style={{
        height: padCount * ITEM_H,
        background: "linear-gradient(to bottom, rgba(255,255,255,1) 0%, rgba(255,255,255,0) 100%)",
      }} />
      {/* Bottom fade */}
      <div className="absolute inset-x-0 bottom-0 z-10 pointer-events-none" style={{
        height: padCount * ITEM_H,
        background: "linear-gradient(to top, rgba(255,255,255,1) 0%, rgba(255,255,255,0) 100%)",
      }} />
      {/* Selection highlight */}
      <div className="absolute inset-x-0 z-0 bg-blue-50 border-y border-blue-200 pointer-events-none"
        style={{ top: padCount * ITEM_H, height: ITEM_H }} />
      {/* Scroll container */}
      <div
        ref={ref}
        style={{ scrollbarWidth: "none", scrollSnapType: "y mandatory" } as React.CSSProperties}
        className="absolute inset-0 overflow-y-scroll"
      >
        <style>{`.no-sb::-webkit-scrollbar{display:none}`}</style>
        {/* Top padding */}
        {Array.from({ length: padCount }).map((_, i) => (
          <div key={`t${i}`} style={{ height: ITEM_H, scrollSnapAlign: "center" }} />
        ))}
        {items.map((item, i) => (
          <div
            key={i}
            onClick={() => goTo(i)}
            style={{ height: ITEM_H, scrollSnapAlign: "center" }}
            className="flex items-center justify-center cursor-pointer select-none"
          >
            <span style={{
              color: i === selectedIndex ? "#1d4ed8" : Math.abs(i - selectedIndex) === 1 ? "#64748b" : "#cbd5e1",
              fontWeight: i === selectedIndex ? 600 : 400,
              fontSize: i === selectedIndex ? "15px" : "13px",
              transition: "color 0.1s, font-size 0.1s",
            }}>
              {item}
            </span>
          </div>
        ))}
        {/* Bottom padding */}
        {Array.from({ length: padCount }).map((_, i) => (
          <div key={`b${i}`} style={{ height: ITEM_H, scrollSnapAlign: "center" }} />
        ))}
      </div>
    </div>
  );
}

// ─── Time Scroll Picker ──────────────────────────────────────────────────────

interface TimePickerProps {
  hour: number;       // 1–12
  minute: number;     // 0–59
  period: "AM" | "PM";
  onHourChange: (h: number) => void;
  onMinuteChange: (m: number) => void;
  onPeriodChange: (p: "AM" | "PM") => void;
}

function TimePicker({ hour, minute, period, onHourChange, onMinuteChange, onPeriodChange }: TimePickerProps) {
  const hours = Array.from({ length: 12 }, (_, i) => String(i + 1));
  const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

  return (
    <div className="flex items-center gap-3">
      {/* Hour column */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Hr</span>
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <WheelColumn
            items={hours}
            selectedIndex={hour - 1}
            onChange={(i) => onHourChange(i + 1)}
            width={56}
          />
        </div>
      </div>

      {/* Colon separator */}
      <span className="text-xl text-slate-300 mt-5 select-none">:</span>

      {/* Minute column */}
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Min</span>
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <WheelColumn
            items={minutes}
            selectedIndex={minute}
            onChange={onMinuteChange}
            width={64}
          />
        </div>
      </div>

      {/* AM / PM segmented toggle */}
      <div className="flex flex-col items-center gap-1 mt-5">
        <div className="flex flex-col border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          {(["AM", "PM"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={`px-5 py-[19px] text-sm font-medium transition-colors leading-none ${
                period === p
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

interface Student {
  id: string;
  name: string;
  studentId: string;
}

interface ClassroomSetupProps {
  onComplete: (classroomId: string, classroomName: string, students: Student[], startTime: string) => void;
}
type ClassroomListItem = { id: string; name: string; studentCount: number };

export function ClassroomSetup({ onComplete }: ClassroomSetupProps) {
  const [mode, setMode] = useState<"select" | "create">("select");
  const [classroomName, setClassroomName] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentId, setNewStudentId] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [classrooms, setClassrooms] = useState<ClassroomListItem[]>([]);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Time picker state
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [period, setPeriod] = useState<"AM" | "PM">("AM");

  const formattedTime = `${hour}:${String(minute).padStart(2, "0")} ${period}`;

  useEffect(() => {
    setLoading(true);
    api<{ classrooms: Array<{ id: string; name: string; studentCount: number }> }>("/api/classrooms")
      .then((res) => setClassrooms(res.classrooms))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load classrooms"))
      .finally(() => setLoading(false));
  }, []);

  const handleSelectClassroom = async (classroom: ClassroomListItem) => {
    try {
      setLoading(true);
      const detail = await api<{ id: string; name: string; students: Student[] }>(`/api/classrooms/${classroom.id}`);
      onComplete(detail.id, detail.name, detail.students, formattedTime);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load classroom");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClassroom = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deleteConfirmId === id) {
      try {
        setLoading(true);
        await api(`/api/classrooms/${id}`, { method: "DELETE" });
        setClassrooms((prev) => prev.filter((c) => c.id !== id));
        setDeleteConfirmId(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Delete failed");
      } finally {
        setLoading(false);
      }
    } else {
      setDeleteConfirmId(id);
    }
  };

  const handleCancelDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteConfirmId(null);
  };

  const handleAddStudent = () => {
    if (!newStudentName.trim() || !newStudentId.trim()) return;

    const newStudent: Student = {
      id: Date.now().toString(),
      name: newStudentName.trim(),
      studentId: newStudentId.trim(),
    };

    setStudents([...students, newStudent]);
    setNewStudentName("");
    setNewStudentId("");
    setShowAddForm(false);
  };

  const handleRemoveStudent = (id: string) => {
    setStudents(students.filter((s) => s.id !== id));
  };

  const handleComplete = async () => {
    if (!classroomName.trim()) {
      alert("Please enter a classroom name");
      return;
    }
    if (students.length === 0) {
      alert("Please add at least one student");
      return;
    }
    try {
      setLoading(true);
      const created = await api<{ id: string; name: string; students: Student[] }>("/api/classrooms", {
        method: "POST",
        body: JSON.stringify({
          name: classroomName,
          students: students.map((s) => ({ name: s.name, studentId: s.studentId })),
        }),
      });
      onComplete(created.id, created.name, created.students, formattedTime);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setLoading(false);
    }
  };

  const canComplete = classroomName.trim() && students.length > 0;

  if (mode === "select") {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        {/* Top bar */}
        <div className="border-b border-slate-200 px-10 py-4" />

        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-xl">
            <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Step 1 of 2</p>
            <h1
              className="text-slate-900 tracking-tight mb-10"
              style={{ fontSize: "2rem", fontWeight: 600, lineHeight: 1.1 }}
            >
              Select a classroom.
            </h1>
            {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
            {loading && <p className="mb-4 text-sm text-slate-500">Loading…</p>}

            {classrooms.length === 0 && (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl">
                <Building2 className="w-8 h-8 mx-auto mb-3 text-slate-300" />
                <p className="text-sm text-slate-400 font-light">No classrooms yet. Create one below.</p>
              </div>
            )}

            <div className="space-y-2">
              <AnimatePresence>
                {classrooms.map((classroom, index) => (
                  <motion.div
                    key={classroom.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    transition={{ delay: index * 0.04 }}
                    onClick={() => deleteConfirmId !== classroom.id && handleSelectClassroom(classroom)}
                    className={`border rounded-lg transition-all group ${
                      deleteConfirmId === classroom.id
                        ? "border-red-200 bg-red-50 cursor-default"
                        : "border-slate-200 hover:border-slate-900 cursor-pointer"
                    }`}
                  >
                    {deleteConfirmId === classroom.id ? (
                      <div className="flex items-center justify-between px-5 py-4">
                        <div className="flex items-center gap-3">
                          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-red-800">Delete "{classroom.name}"?</p>
                            <p className="text-xs text-red-500 mt-0.5">This cannot be undone.</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleCancelDelete}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={(e) => handleDeleteClassroom(classroom.id, e)}
                            className="px-3 py-1.5 text-xs font-medium bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between px-5 py-4">
                        <div>
                          <p className="font-semibold text-slate-900 text-sm group-hover:text-slate-900">
                            {classroom.name}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {classroom.studentCount} student{classroom.studentCount !== 1 ? "s" : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => handleDeleteClassroom(classroom.id, e)}
                            className="p-1.5 text-slate-300 hover:text-red-500 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                            title="Delete classroom"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 transition-colors" />
                        </div>
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Create new */}
              <button
                onClick={() => setMode("create")}
                className="w-full flex items-center justify-center gap-2 px-5 py-4 border border-dashed border-slate-300 rounded-lg text-sm text-slate-400 hover:text-slate-700 hover:border-slate-400 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create new classroom
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top bar */}
      <div className="border-b border-slate-200 px-10 py-4" />

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-xl space-y-8">
          <div>
            <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Step 1 of 2 — Create</p>
            <h1
              className="text-slate-900 tracking-tight"
              style={{ fontSize: "2rem", fontWeight: 600, lineHeight: 1.1 }}
            >
              Create a classroom.
            </h1>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}

          {/* Back */}
          <button
            onClick={() => setMode("select")}
            className="text-sm text-slate-500 hover:text-slate-900 transition-colors"
          >
            ← Back to selection
          </button>

          {/* Classroom Name */}
          <div>
            <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
              Classroom Name
            </label>
            <input
              type="text"
              value={classroomName}
              onChange={(e) => setClassroomName(e.target.value)}
              placeholder="e.g., REAL - CPSC4140 Live Classroom"
              className="w-full px-4 py-3 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 transition-colors text-sm"
            />
          </div>

          {/* Start Time */}
          <div>
            <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
              Start Time
            </label>
            <div className="flex items-center gap-6 p-5 border border-slate-200 rounded-lg bg-slate-50">
              <TimePicker
                hour={hour}
                minute={minute}
                period={period}
                onHourChange={setHour}
                onMinuteChange={setMinute}
                onPeriodChange={setPeriod}
              />
              <div className="flex-1 pl-6 border-l border-slate-200">
                <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Selected</p>
                <p className="text-2xl font-semibold text-slate-900 tracking-tight">{formattedTime}</p>
                <p className="text-xs text-slate-400 mt-1">Scroll · tap AM/PM to toggle</p>
              </div>
            </div>
          </div>

          {/* Students */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Students <span className="text-slate-400 normal-case">({students.length})</span>
              </label>
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add student
              </button>
            </div>

            {/* Add form */}
            <AnimatePresence>
              {showAddForm && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-3 p-4 border border-slate-200 rounded-lg bg-slate-50 overflow-hidden"
                >
                  <div className="grid md:grid-cols-2 gap-3 mb-3">
                    <input
                      type="text"
                      value={newStudentName}
                      onChange={(e) => setNewStudentName(e.target.value)}
                      placeholder="Student name"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 transition-colors"
                      onKeyDown={(e) => e.key === "Enter" && handleAddStudent()}
                    />
                    <input
                      type="text"
                      value={newStudentId}
                      onChange={(e) => setNewStudentId(e.target.value)}
                      placeholder="Student ID"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 transition-colors"
                      onKeyDown={(e) => e.key === "Enter" && handleAddStudent()}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleAddStudent}
                      disabled={!newStudentName.trim() || !newStudentId.trim()}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                    >
                      Add
                    </button>
                    <button
                      onClick={() => { setShowAddForm(false); setNewStudentName(""); setNewStudentId(""); }}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Student list */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              {students.length === 0 ? (
                <div className="py-10 text-center">
                  <Users className="w-7 h-7 mx-auto mb-3 text-slate-200" />
                  <p className="text-sm text-slate-400">No students yet</p>
                  <p className="text-xs text-slate-300 mt-1">Click "Add student" to get started</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  <AnimatePresence>
                    {students.map((student, index) => (
                      <motion.div
                        key={student.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ delay: index * 0.04 }}
                        className="flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                            <span className="text-xs font-semibold text-slate-500">
                              {student.name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-slate-900">{student.name}</p>
                            <p className="text-xs text-slate-400">{student.studentId}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveStudent(student.id)}
                          className="p-1.5 text-slate-300 hover:text-red-500 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* Submit */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-400">You can modify this later in the dashboard</p>
            <button
              onClick={handleComplete}
              disabled={!canComplete}
              className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              Start Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}