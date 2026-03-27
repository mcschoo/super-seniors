import { Eye, RefreshCw, QrCode, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";

interface CodeDisplayProps {
  codeSequence: number[];
  onRegenerateCode: () => void;
}

export function CodeDisplay({ codeSequence, onRegenerateCode }: CodeDisplayProps) {
  const bubbles = Array.from({ length: 9 }, (_, i) => i);
  const [showQR, setShowQR] = useState(false);

  return (
    <div className="space-y-6">
      {/* Main code panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-8">
        {/* Header row */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-xs text-slate-400 tracking-widest uppercase mb-1">Current Code</p>
            <h2 className="text-slate-900" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
              Show this to your students
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Students must select bubbles in the highlighted order
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onRegenerateCode}
              className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Regenerate
            </button>
            <button
              onClick={() => setShowQR(true)}
              className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:border-slate-400 hover:text-slate-900 transition-colors"
            >
              <QrCode className="w-4 h-4" />
              QR Code
            </button>
          </div>
        </div>

        {/* Bubble grid */}
        <div className="grid grid-cols-3 gap-5 max-w-[260px] mx-auto mb-8">
          {bubbles.map((index) => {
            const isCorrect = codeSequence.includes(index);
            const order = codeSequence.indexOf(index) + 1;

            return (
              <motion.div
                key={index}
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: index * 0.04 }}
                className={`relative aspect-square rounded-full border-2 transition-all duration-150 ${
                  isCorrect
                    ? "bg-slate-900 border-slate-900"
                    : "bg-white border-slate-500"
                }`}
              >
                {isCorrect ? (
                  <span
                    className="absolute inset-0 flex items-center justify-center text-white"
                    style={{ fontSize: "1.5rem", fontWeight: 600 }}
                  >
                    {order}
                  </span>
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-2 h-2 rounded-full bg-slate-500" />
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Sequence row */}
        <div className="border-t border-slate-100 pt-6">
          <div className="flex items-center justify-center gap-3">
            <Eye className="w-4 h-4 text-slate-400" strokeWidth={1.5} />
            <span className="text-sm text-slate-500 mr-2">Sequence:</span>
            {codeSequence.map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3 + i * 0.08 }}
                  className="w-9 h-9 rounded-full bg-slate-900 flex items-center justify-center"
                >
                  <span className="text-white text-sm font-semibold">{i + 1}</span>
                </motion.div>
                {i < codeSequence.length - 1 && (
                  <span className="text-slate-500 text-sm">→</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-xs text-slate-400 tracking-widest uppercase mb-4">Instructions for students</p>
        <ol className="space-y-3">
          {[
            "Connect to the classroom BLE beacon from your device",
            "Select the 3 bubbles in the exact order shown above",
            "Your attendance will be automatically marked",
          ].map((step, i) => (
            <li key={i} className="flex items-start gap-4">
              <span className="flex-shrink-0 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-semibold mt-0.5">
                {i + 1}
              </span>
              <span className="text-sm text-slate-600">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* QR Modal */}
      {showQR && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-6">
          <div className="bg-white rounded-xl border border-slate-200 p-10 relative w-full max-w-2xl">
            <button
              onClick={() => setShowQR(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4 text-slate-500" />
            </button>
            <p className="text-xs text-slate-400 tracking-widest uppercase mb-2">QR Code</p>
            <h3 className="font-semibold text-slate-900 mb-1">Scan to connect</h3>
            <p className="text-sm text-slate-500 mb-8">Students can scan this to connect to the classroom BLE beacon</p>
            <div className="flex items-center justify-center">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=480x480&data=https://example.com/classroom-beacon"
                alt="QR Code"
                className="w-full max-w-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}