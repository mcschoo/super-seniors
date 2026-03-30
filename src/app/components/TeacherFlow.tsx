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
  const [sessionId, setSessionId] = useState("");
  const [classroomId, setClassroomId] = useState("");

  const handleSetupComplete = (id: string, name: string, studentList: Student[], time: string) => {
    setClassroomId(id);
    setClassroomName(name);
    setStudents(studentList);
    setStartTime(time);
    setStep("broadcasting");
  };

  return (
    <div className="min-h-screen bg-white">
      {step === "login" && <LoginScreen role="teacher" onLogin={(_user) => setStep("setup")} />}
      {step === "setup" && <ClassroomSetup onComplete={handleSetupComplete} />}
      {step === "broadcasting" && (
        <Broadcasting
          classroomId={classroomId}
          classroomName={classroomName}
          startTime={startTime}
          onStartSession={({ sessionId, classroomId }) => {
            setSessionId(sessionId);
            setClassroomId(classroomId);
            setStep("dashboard");
          }}
        />
      )}
      {step === "dashboard" && (
        <TeacherDashboard 
          sessionId={sessionId}
          classroomId={classroomId}
          classroomName={classroomName} 
          registeredStudents={students} 
          startTime={startTime}
        />
      )}
    </div>
  );
}