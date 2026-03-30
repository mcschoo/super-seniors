import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AlertCircle } from "lucide-react";
import { api, ApiError } from "../../lib/api";

interface BubbleGridProps {
  sessionId: string;
  onSuccess: () => void;
}

export function BubbleGrid({ sessionId, onSuccess }: BubbleGridProps) {
  const [selectedBubbles, setSelectedBubbles] = useState<number[]>([]);
  const [attemptsLeft, setAttemptsLeft] = useState(3);
  const [isShaking, setIsShaking] = useState(false);
  const [showError, setShowError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleBubbleClick = async (index: number) => {
    if (selectedBubbles.length >= 3 || selectedBubbles.includes(index) || isSubmitting) return;

    const newSelected = [...selectedBubbles, index];
    setSelectedBubbles(newSelected);

    if (newSelected.length === 3) {
      setIsSubmitting(true);
      try {
        const res = await api<{ correct: boolean; attemptsRemaining?: number; message?: string }>(
          `/api/sessions/${sessionId}/code/verify`,
          { method: "POST", body: JSON.stringify({ sequence: newSelected }) },
        );
        if (res.correct) {
          setMessage(res.message ?? "Attendance recorded");
          setTimeout(() => { onSuccess(); }, 800);
          return;
        }
        setAttemptsLeft(res.attemptsRemaining ?? Math.max(0, attemptsLeft - 1));
        setIsShaking(true);
        setShowError(true);
        setTimeout(() => {
          setIsShaking(false);
          setSelectedBubbles([]);
          setTimeout(() => { setShowError(false); }, 400);
        }, 600);
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) setAttemptsLeft(0);
        setShowError(true);
        setMessage(err instanceof Error ? err.message : "Verification failed");
        setTimeout(() => {
          setSelectedBubbles([]);
          setShowError(false);
        }, 800);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const bubbles = Array.from({ length: 9 }, (_, i) => i);
  const isSelected = (index: number) => selectedBubbles.includes(index);
  const selectionOrder = (index: number) => selectedBubbles.indexOf(index) + 1;

  if (attemptsLeft === 0) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <div className="border-b border-slate-200 px-10 py-4">
        </div>
        <div className="flex-1 flex items-center justify-center px-6">
          <div className="text-center max-w-sm">
            <div className="w-12 h-12 rounded-full border-2 border-red-400 flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="w-5 h-5 text-red-500" strokeWidth={1.5} />
            </div>
            <h1
              className="text-slate-900 tracking-tight mb-3"
              style={{ fontSize: "1.75rem", fontWeight: 600, lineHeight: 1.15 }}
            >
              No attempts remaining
            </h1>
            <p className="text-slate-500 text-sm">Please contact your instructor for assistance.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top bar */}
      <div className="border-b border-slate-200 px-10 py-4 flex items-center justify-between">
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          {/* Header */}
          <div className="mb-10">
            <p className="text-xs text-slate-400 tracking-widest uppercase mb-3">Step 3 of 3</p>
            <h1
              className="text-slate-900 tracking-tight"
              style={{ fontSize: "2rem", fontWeight: 600, lineHeight: 1.15 }}
            >
              Enter your<br />attendance code.
            </h1>
            <p className="text-slate-500 text-sm mt-3">
              Select 3 bubbles in the exact sequence shown by your instructor.
            </p>
          </div>

          {/* Error message */}
          <AnimatePresence>
            {showError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mb-6 flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg"
              >
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" strokeWidth={1.5} />
                <span className="text-sm text-red-700">{message ?? "Incorrect sequence. Try again."}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bubble grid */}
          <motion.div
            animate={isShaking ? { x: [-8, 8, -8, 8, 0] } : {}}
            transition={{ duration: 0.35 }}
            className="grid grid-cols-3 gap-5 max-w-[280px] mx-auto"
          >
            {bubbles.map((index) => {
              const selected = isSelected(index);
              const order = selectionOrder(index);

              return (
                <button
                  key={index}
                  onClick={() => handleBubbleClick(index)}
                  disabled={selected || selectedBubbles.length >= 3}
                  className={`relative aspect-square rounded-full border-2 transition-all duration-150 focus:outline-none disabled:cursor-not-allowed ${
                    selected
                      ? "bg-slate-900 border-slate-900"
                      : "bg-white border-slate-500 hover:border-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {selected ? (
                    <span
                      className="absolute inset-0 flex items-center justify-center text-white"
                      style={{ fontSize: "1.25rem", fontWeight: 600 }}
                    >
                      {order}
                    </span>
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-2 h-2 rounded-full bg-slate-500" />
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>

          {/* Attempts left — beneath the grid */}
          <div className="flex items-center justify-center gap-2 mt-5">
            <span className="text-xs text-slate-500 mr-1">Attempts left</span>
            {Array.from({ length: 3 }).map((_, i) => (
              <span
                key={i}
                className={`inline-block w-1.5 h-1.5 rounded-full ${
                  i < attemptsLeft ? "bg-slate-900" : "bg-slate-200"
                }`}
              />
            ))}
          </div>

          {/* Verifying */}
          <AnimatePresence>
            {selectedBubbles.length === 3 && !isShaking && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-8 text-center"
              >
                <p className="text-sm text-slate-500">{isSubmitting ? "Verifying sequence…" : message ?? "Sequence submitted"}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}