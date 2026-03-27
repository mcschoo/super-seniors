import { useEffect, useState } from "react";
import { Bluetooth, Loader2 } from "lucide-react";
import { motion } from "motion/react";

interface BroadcastingProps {
  onStartSession: () => void;
}

export function Broadcasting({ onStartSession }: BroadcastingProps) {
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => { setIsLive(true); }, 1500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLive) {
      const timer = setTimeout(() => { onStartSession(); }, 2200);
      return () => clearTimeout(timer);
    }
  }, [isLive, onStartSession]);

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

            <p className="text-slate-500 text-sm mb-10">Room 301 · BLE Beacon</p>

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
