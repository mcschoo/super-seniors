import { useNavigate } from "react-router";
import logoImg from "@/assets/2a4aa8ce18683610db733c4cd4058fc893a8ca6e.png";

export function LogoHomeButton() {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate("/")}
      title="Go to Home"
      className="fixed top-4 left-4 z-50 flex items-center gap-3 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 rounded-xl group"
      style={{ background: "transparent" }}
    >
      <div
        className="rounded-full overflow-hidden shadow-lg group-hover:shadow-xl transition-all duration-200 group-hover:scale-105 group-active:scale-95 shrink-0"
        style={{ width: 62, height: 62 }}
      >
        <img
          src={logoImg}
          alt="SuperSeniors Attendance"
          className="w-full h-full object-cover"
          draggable={false}
        />
      </div>
      <span className="text-slate-800 tracking-tight font-semibold text-base leading-tight text-left drop-shadow-sm">
        SuperSeniors<br />Attendance
      </span>
    </button>
  );
}