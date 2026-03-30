import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

export function JoinSession() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    const authToken = localStorage.getItem("token");
    if (!authToken) {
      setError("Please log in first, then scan the QR code again.");
      return;
    }

    fetch(`${API}/api/join/${token}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Join failed");
        localStorage.setItem("sessionId", data.sessionId);
        localStorage.setItem("classroomName", data.classroomName);
        navigate("/student", { state: { step: "connected", qr: true } });
      })
      .catch((err) => setError(err.message));
  }, [token, navigate]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-6">
        <div className="w-full max-w-sm space-y-4 text-center">
          <div className="text-4xl">⚠️</div>
          <h1 className="text-xl font-semibold text-gray-900">Unable to Join</h1>
          <p className="text-sm text-gray-600">{error}</p>
          <button
            onClick={() => navigate("/")}
            className="mt-4 rounded-lg bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white">
      <div className="text-center space-y-3">
        <div className="h-8 w-8 mx-auto animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        <p className="text-sm text-gray-600">Joining session...</p>
      </div>
    </div>
  );
}
