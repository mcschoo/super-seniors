import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";

interface ConnectionSuccessProps {
  onContinue: () => void;
}

export function ConnectionSuccess({ onContinue }: ConnectionSuccessProps) {
  const classroomName = localStorage.getItem("classroomName") ?? "classroom";

  useEffect(() => {
    const timer = setTimeout(() => { onContinue(); }, 2200);
    return () => clearTimeout(timer);
  }, [onContinue]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-slate-900 flex flex-col items-center justify-center px-6"
    >
      <div className="text-center max-w-sm">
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
          Bluetooth connected
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-white tracking-tight"
          style={{ fontSize: "2.5rem", fontWeight: 600, lineHeight: 1.1 }}
        >
          Connected to<br />{classroomName}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="text-slate-500 text-sm mt-6"
        >
          Preparing attendance code…
        </motion.p>
      </div>
    </motion.div>
  );
}
