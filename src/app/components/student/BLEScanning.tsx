import { useState, useEffect } from "react";
import { Bluetooth, Loader2, Wifi } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

interface Device {
  id: string;
  name: string;
  room: string;
}

interface BLEScanningProps {
  onConnect: () => void;
}

export function BLEScanning({ onConnect }: BLEScanningProps) {
  const [scanning, setScanning] = useState(true);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDevices([
        { id: "1", name: "Classroom A", room: "Room 301" },
        { id: "2", name: "Classroom B", room: "Room 302" },
        { id: "3", name: "Classroom C", room: "Room 303" },
      ]);
      setScanning(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  const handleConnect = (deviceId: string) => {
    setSelectedDevice(deviceId);
    setConnecting(true);
    setTimeout(() => { onConnect(); }, 1400);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top bar */}
      <div className="border-b border-slate-200 px-10 py-4 flex items-center justify-between">
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Status header */}
          <div className="mb-10">
            <div className="flex items-center gap-3 mb-4">
              <Bluetooth
                className={`w-5 h-5 ${scanning ? "text-blue-500" : "text-slate-900"}`}
                strokeWidth={1.5}
              />
              <p className="text-xs text-slate-400 tracking-widest uppercase">
                {scanning ? "Scanning for classrooms" : "Select a classroom"}
              </p>
            </div>
            <h1
              className="text-slate-900 tracking-tight"
              style={{ fontSize: "2rem", fontWeight: 600, lineHeight: 1.15 }}
            >
              {scanning ? "Looking for nearby\nbeacons…" : "Available\nClassrooms"}
            </h1>
            <div className="flex items-center gap-2 mt-3">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${scanning ? "bg-blue-500 animate-pulse" : "bg-green-500"}`}
              />
              <span className="text-xs text-slate-500">
                {scanning ? "Scanning…" : `${devices.length} found`}
              </span>
            </div>
          </div>

          {/* Scanning state */}
          {scanning && (
            <div className="flex items-center gap-4 py-8 border-t border-slate-100">
              <Loader2 className="w-5 h-5 text-blue-500 animate-spin shrink-0" />
              <p className="text-slate-500 text-sm">This usually takes a few seconds</p>
            </div>
          )}

          {/* Device list */}
          <AnimatePresence>
            {!scanning && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="border-t border-slate-100 divide-y divide-slate-100"
              >
                {devices.map((device, index) => (
                  <motion.button
                    key={device.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08 }}
                    onClick={() => handleConnect(device.id)}
                    disabled={connecting}
                    className={`w-full group flex items-center justify-between py-5 px-1 text-left transition-colors disabled:opacity-60 disabled:cursor-not-allowed hover:bg-slate-50 -mx-1 px-1 rounded-lg ${
                      selectedDevice === device.id ? "bg-slate-50" : ""
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center">
                        <Wifi className="w-4 h-4 text-slate-400" strokeWidth={1.5} />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{device.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{device.room}</p>
                      </div>
                    </div>

                    {connecting && selectedDevice === device.id ? (
                      <div className="flex items-center gap-2 text-blue-600 text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Connecting</span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 group-hover:text-slate-900 transition-colors">
                        Connect →
                      </span>
                    )}
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}