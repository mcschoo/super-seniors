import { useEffect, useState } from "react";
import { Bluetooth, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { api } from "../../lib/api";

interface BroadcastingProps {
  classroomId: string;
  classroomName: string;
  startTime: string;
  onStartSession: (payload: { sessionId: string; classroomId: string }) => void;
}

export function Broadcasting({ classroomId, classroomName, startTime, onStartSession }: BroadcastingProps) {
  const [isLive, setIsLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const classroomRes = await api<{ classrooms: Array<{ id: string; name: string }> }>("/api/classrooms");
        const classroom = classroomRes.classrooms.find((c) => c.id === classroomId) ?? classroomRes.classrooms.find((c) => c.name === classroomName) ?? classroomRes.classrooms[0];
        if (!classroom) throw new Error("No classroom found for this teacher.");
        const session = await api<{ sessionId: string }>("/api/sessions", {
          method: "POST",
          body: JSON.stringify({ classroomId: classroom.id, startTime: new Date().toISOString() }),
        });
        await api(`/api/sessions/${session.sessionId}/beacon/start`, { method: "POST" });
        if (!mounted) return;
        localStorage.setItem("sessionId", session.sessionId);
        localStorage.setItem("classroomId", classroom.id);
        localStorage.setItem("classroomName", classroom.name);
        setIsLive(true);
        setTimeout(() => onStartSession({ sessionId: session.sessionId, classroomId: classroom.id }), 800);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : "Unable to start broadcasting");
      }
    })();
    return () => { mounted = false; };
  }, [classroomId, classroomName, onStartSession, startTime]);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top bar */}
      <div className="border-b border-slate-200 px-10 py-4 flex items-center justify-end">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full transition-colors duration-500 ${
              isLive ? "bg-green-500" : "bg-slate-300"
            }`}
          />
          <span className="text-xs text-slate-500">{isLive ? "Live" : "Initializing"}</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-3 mb-6">
              <Bluetooth
                className={`w-5 h-5 transition-colors duration-500 ${isLive ? "text-blue-600" : "text-slate-300"}`}
                strokeWidth={1.5}
              />
              <p className="text-xs text-slate-400 tracking-widest uppercase">
                {isLive ? "Beacon active" : "Starting beacon"}
              </p>
            </div>

            <h1
              className="text-slate-900 tracking-tight mb-4"
              style={{ fontSize: "2.25rem", fontWeight: 600, lineHeight: 1.1 }}
            >
              {isLive ? "Broadcasting\nto students." : "Starting\nbroadcast…"}
            </h1>

            <p className="text-slate-500 text-sm mb-10">{classroomName} · BLE Beacon</p>
            {error && <p className="text-sm text-red-600 mb-6">{error}</p>}

            <div className="flex items-center gap-3 border-t border-slate-100 pt-8">
              {isLive ? (
                <>
                  <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
                  <span className="text-sm text-slate-700 font-medium">
                    LIVE — students can now discover this classroom
                  </span>
                </>
              ) : (
                <>
                  <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                  <span className="text-sm text-slate-500">Initializing BLE beacon…</span>
                </>
              )}
            </div>

            {isLive && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="mt-4 text-xs text-slate-400"
              >
                Loading dashboard…
              </motion.p>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
