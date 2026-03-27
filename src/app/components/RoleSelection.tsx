import { useNavigate } from "react-router";
import { GraduationCap, Presentation, ArrowRight } from "lucide-react";

export function RoleSelection() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top bar */}
      <div className="border-b border-slate-200 px-10 py-4 flex items-center justify-between">
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-lg">
          {/* Headline */}
          <p className="text-xs text-slate-400 tracking-widest uppercase mb-6">Who are you?</p>
          <h1
            className="text-slate-900 tracking-tight mb-12"
            style={{ fontSize: "clamp(2.5rem, 5vw, 3.5rem)", fontWeight: 600, lineHeight: 1.1 }}
          >
            Select your role<br />to continue.
          </h1>

          {/* Role options */}
          <div className="space-y-3">
            {[
              {
                id: "student",
                title: "Student",
                desc: "Join a classroom and mark your attendance",
                Icon: GraduationCap,
                path: "/student",
              },
              {
                id: "teacher",
                title: "Teacher",
                desc: "Manage classroom attendance and analytics",
                Icon: Presentation,
                path: "/teacher",
              },
            ].map((role) => (
              <button
                key={role.id}
                onClick={() => navigate(role.path)}
                className="w-full group flex items-center justify-between px-6 py-5 border border-slate-200 rounded-lg hover:border-slate-900 hover:bg-slate-50 transition-all duration-150 text-left"
              >
                <div className="flex items-center gap-5">
                  <role.Icon className="w-5 h-5 text-slate-400 group-hover:text-slate-900 transition-colors shrink-0" strokeWidth={1.5} />
                  <div>
                    <p className="font-semibold text-slate-900 text-base">{role.title}</p>
                    <p className="text-sm text-slate-500 mt-0.5">{role.desc}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-900 transition-colors shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer rule */}
      <div className="border-t border-slate-100 px-10 py-4">
        <p className="text-xs text-slate-300">SuperSeniors · v1.0</p>
      </div>
    </div>
  );
}