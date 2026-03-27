import { useDrag } from "react-dnd";
import { GripVertical } from "lucide-react";
import { motion } from "motion/react";
import type { Student } from "./AttendanceView";

interface StudentRowProps {
  student: Student;
}

const ItemType = "STUDENT";

export function StudentRow({ student }: StudentRowProps) {
  const [{ isDragging }, drag] = useDrag({
    type: ItemType,
    item: { id: student.id, currentStatus: student.status },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const isPresent = student.status === "attending";

  return (
    <motion.div
      ref={drag}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={`group flex items-center gap-3 px-3 py-3 rounded-lg border cursor-move transition-all ${
        isDragging
          ? "opacity-40 scale-95"
          : isPresent
          ? "bg-green-50 border-green-100 hover:border-green-200"
          : "bg-white border-slate-100 hover:border-slate-200"
      }`}
    >
      <GripVertical
        className="w-4 h-4 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
        strokeWidth={1.5}
      />

      {/* Avatar initial */}
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
          isPresent ? "bg-green-200 text-green-800" : "bg-slate-100 text-slate-500"
        }`}
      >
        {student.name.charAt(0)}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900 truncate">{student.name}</p>
        {student.timestamp && (
          <p className="text-xs text-slate-400">Checked in {student.timestamp}</p>
        )}
      </div>

      <span
        className={`text-xs shrink-0 ${
          isPresent ? "text-green-600 font-medium" : "text-slate-400"
        }`}
      >
        {isPresent ? "Present" : "Absent"}
      </span>
    </motion.div>
  );
}
