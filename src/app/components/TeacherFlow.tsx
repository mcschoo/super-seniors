import { useState } from "react";
import { LoginScreen } from "./LoginScreen";
import { ClassroomSetup } from "./teacher/ClassroomSetup";
import { Broadcasting } from "./teacher/Broadcasting";
import { TeacherDashboard } from "./teacher/TeacherDashboard";

type TeacherStep = "login" | "setup" | "broadcasting" | "dashboard";

interface Student {
  id: string;
  name: string;
  studentId: string;
}

export function TeacherFlow() {
  const [step, setStep] = useState<TeacherStep>("login");
  const [classroomName, setClassroomName] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [startTime, setStartTime] = useState("");

  const handleSetupComplete = (name: string, studentList: Student[], time: string) => {
    setClassroomName(name);
    setStudents(studentList);
    setStartTime(time);
    setStep("broadcasting");
  };

  return (
    <div className="min-h-screen bg-white">
      {step === "login" && <LoginScreen role="teacher" onLogin={() => setStep("setup")} />}
      {step === "setup" && <ClassroomSetup onComplete={handleSetupComplete} />}
      {step === "broadcasting" && (
        <Broadcasting onStartSession={() => setStep("dashboard")} />
      )}
      {step === "dashboard" && (
        <TeacherDashboard 
          classroomName={classroomName} 
          registeredStudents={students} 
          startTime={startTime}
        />
      )}
    </div>
  );
}