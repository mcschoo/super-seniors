import { useState } from "react";
import { LoginScreen } from "./LoginScreen";
import { BLEScanning } from "./student/BLEScanning";
import { ConnectionSuccess } from "./student/ConnectionSuccess";
import { BubbleGrid } from "./student/BubbleGrid";
import { AttendanceSuccess } from "./student/AttendanceSuccess";

type StudentStep = "login" | "scanning" | "connected" | "bubbleGrid" | "success";

export function StudentFlow() {
  const [step, setStep] = useState<StudentStep>("login");

  return (
    <div className="min-h-screen bg-white">
      {step === "login" && <LoginScreen role="student" onLogin={() => setStep("scanning")} />}
      {step === "scanning" && <BLEScanning onConnect={() => setStep("connected")} />}
      {step === "connected" && <ConnectionSuccess onContinue={() => setStep("bubbleGrid")} />}
      {step === "bubbleGrid" && <BubbleGrid onSuccess={() => setStep("success")} />}
      {step === "success" && <AttendanceSuccess />}
    </div>
  );
}