import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { LoginScreen } from "./LoginScreen";
import { BLEScanning } from "./student/BLEScanning";
import { ConnectionSuccess } from "./student/ConnectionSuccess";
import { BubbleGrid } from "./student/BubbleGrid";
import { AttendanceSuccess } from "./student/AttendanceSuccess";

type StudentStep = "login" | "scanning" | "connected" | "bubbleGrid" | "success";

export function StudentFlow() {
  const location = useLocation();
  const [step, setStep] = useState<StudentStep>("login");
  const [sessionId, setSessionId] = useState<string>(localStorage.getItem("sessionId") ?? "");

  useEffect(() => {
    const initial = (location.state as { step?: StudentStep } | null)?.step;
    if (initial) setStep(initial);
  }, [location.state]);

  return (
    <div className="min-h-screen bg-white">
      {step === "login" && <LoginScreen role="student" onLogin={(_user) => setStep("scanning")} />}
      {step === "scanning" && <BLEScanning onConnect={(sid, classroomName) => {
        setSessionId(sid);
        localStorage.setItem("sessionId", sid);
        localStorage.setItem("classroomName", classroomName);
        setStep("connected");
      }} />}
      {step === "connected" && <ConnectionSuccess onContinue={() => setStep("bubbleGrid")} />}
      {step === "bubbleGrid" && <BubbleGrid sessionId={sessionId} onSuccess={() => setStep("success")} />}
      {step === "success" && <AttendanceSuccess />}
    </div>
  );
}