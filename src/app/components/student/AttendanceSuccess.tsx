import { CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";
import { useNavigate } from "react-router";

export function AttendanceSuccess() {
  const navigate = useNavigate();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-slate-900 flex flex-col"
    >
      {/* Top bar */}
      <div className="border-b border-slate-700 px-10 py-4" />

      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="mb-8"
          >
            <CheckCircle2 className="w-16 h-16 text-green-400 mx-auto" strokeWidth={1.5} />
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="text-xs text-slate-400 tracking-widest uppercase mb-3"
          >
            Attendance recorded
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-white tracking-tight mb-4"
            style={{ fontSize: "2.5rem", fontWeight: 600, lineHeight: 1.1 }}
          >
            You're marked<br />as present.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="text-slate-400 text-sm mb-10"
          >
            {new Date().toLocaleString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </motion.p>

          <motion.button
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            onClick={() => navigate("/")}
            className="px-8 py-3 border border-slate-600 text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            Return to Home
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
