export const API_BASE = "";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Mock data store – purely in-memory, resets on page reload
// ---------------------------------------------------------------------------

interface MockStudent {
  id: string;
  name: string;
  studentId: string;
}

interface MockClassroom {
  id: string;
  name: string;
  students: MockStudent[];
}

interface MockSession {
  id: string;
  classroomId: string;
  isLive: boolean;
  bleBeaconId: string;
  codeSequence: number[];
  codeExpiresAt: string;
  attendance: Map<string, { status: "attending" | "not-attending"; timestamp?: string }>;
}

const store = {
  classrooms: [
    {
      id: "cls-1",
      name: "CPSC 4140 — Software Engineering",
      students: [
        { id: "s1", name: "Alex Rivera", studentId: "A12345" },
        { id: "s2", name: "Jordan Chen", studentId: "A12346" },
        { id: "s3", name: "Maya Patel", studentId: "A12347" },
        { id: "s4", name: "Sam Williams", studentId: "A12348" },
        { id: "s5", name: "Taylor Brooks", studentId: "A12349" },
        { id: "s6", name: "Casey Morgan", studentId: "A12350" },
        { id: "s7", name: "Jamie Lee", studentId: "A12351" },
        { id: "s8", name: "Riley Thompson", studentId: "A12352" },
      ],
    },
    {
      id: "cls-2",
      name: "CPSC 3120 — Data Structures",
      students: [
        { id: "s9", name: "Avery Davis", studentId: "A22301" },
        { id: "s10", name: "Drew Kim", studentId: "A22302" },
        { id: "s11", name: "Morgan Clark", studentId: "A22303" },
        { id: "s12", name: "Quinn Foster", studentId: "A22304" },
        { id: "s13", name: "Sage Mitchell", studentId: "A22305" },
        { id: "s14", name: "Dakota Hayes", studentId: "A22306" },
      ],
    },
  ] as MockClassroom[],

  sessions: new Map<string, MockSession>(),
  nextId: 100,
};

function genId() {
  return `mock-${++store.nextId}`;
}

function generateBubbleCode(): number[] {
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const code: number[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    code.push(pool.splice(idx, 1)[0]);
  }
  return code;
}

// Wireframe: students always succeed by entering the middle column, top to bottom.
const STUDENT_CORRECT_SEQUENCE = [1, 4, 7];

function getActiveSession(): MockSession | undefined {
  for (const s of store.sessions.values()) {
    if (s.isLive) return s;
  }
  return undefined;
}

// Per-session attempts tracker for bubble code verification
const attemptsBySession = new Map<string, number>();

// ---------------------------------------------------------------------------
// Mock route handler
// ---------------------------------------------------------------------------

type RouteMatch = { params: Record<string, string> };

function matchRoute(pattern: string, path: string): RouteMatch | null {
  const patternParts = pattern.split("/");
  const pathParts = path.split("/");
  if (patternParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(":")) {
      params[patternParts[i].slice(1)] = pathParts[i];
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return { params };
}

async function mockFetch(path: string, init: RequestInit = {}): Promise<unknown> {
  const method = (init.method ?? "GET").toUpperCase();
  const body = init.body ? JSON.parse(init.body as string) : {};

  const [pathPart, queryString] = path.split("?");
  const query = Object.fromEntries(new URLSearchParams(queryString ?? ""));

  let m: RouteMatch | null;

  // ── Auth ────────────────────────────────────────────────────────────────
  if (method === "POST" && pathPart === "/api/auth/login") {
    const role = body.username?.toLowerCase().includes("student") ? "STUDENT" : "TEACHER";
    return {
      user: { id: role === "TEACHER" ? "teacher-1" : "student-1", username: body.username, role, name: body.username },
      token: "mock-jwt-token",
    };
  }

  // ── Classrooms ──────────────────────────────────────────────────────────
  if (method === "GET" && pathPart === "/api/classrooms") {
    return {
      classrooms: store.classrooms.map((c) => ({ id: c.id, name: c.name, studentCount: c.students.length })),
    };
  }

  if ((m = matchRoute("/api/classrooms/:id", pathPart)) && method === "GET") {
    const cls = store.classrooms.find((c) => c.id === m!.params.id);
    if (!cls) throw new ApiError(404, "Classroom not found");
    return { id: cls.id, name: cls.name, students: cls.students };
  }

  if (method === "POST" && pathPart === "/api/classrooms") {
    const id = genId();
    const students = (body.students ?? []).map((s: { name: string; studentId: string }, i: number) => ({
      id: `${id}-s${i}`,
      name: s.name,
      studentId: s.studentId,
    }));
    const cls: MockClassroom = { id, name: body.name, students };
    store.classrooms.push(cls);
    return { id: cls.id, name: cls.name, students: cls.students };
  }

  if ((m = matchRoute("/api/classrooms/:id", pathPart)) && method === "DELETE") {
    store.classrooms = store.classrooms.filter((c) => c.id !== m!.params.id);
    return { ok: true };
  }

  // ── Sessions ────────────────────────────────────────────────────────────
  if (method === "POST" && pathPart === "/api/sessions") {
    const id = genId();
    const code = generateBubbleCode();
    const session: MockSession = {
      id,
      classroomId: body.classroomId,
      isLive: false,
      bleBeaconId: crypto.randomUUID(),
      codeSequence: code,
      codeExpiresAt: new Date(Date.now() + 600_000).toISOString(),
      attendance: new Map(),
    };
    store.sessions.set(id, session);
    return { sessionId: id };
  }

  // ── Beacon start / stop ─────────────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/beacon/start", pathPart)) && method === "POST") {
    const session = store.sessions.get(m.params.sessionId);
    if (session) session.isLive = true;
    return { bleBeaconId: session?.bleBeaconId ?? "mock-ble", isLive: true };
  }

  if ((m = matchRoute("/api/sessions/:sessionId/beacon/stop", pathPart)) && method === "POST") {
    const session = store.sessions.get(m.params.sessionId);
    if (session) session.isLive = false;
    return { isLive: false };
  }

  // ── Beacon discovery (student) ──────────────────────────────────────────
  if (method === "GET" && pathPart === "/api/beacons/discover") {
    const beacons: Array<{ sessionId: string; classroomName: string; bleBeaconId: string }> = [];
    for (const [, session] of store.sessions) {
      if (!session.isLive) continue;
      const cls = store.classrooms.find((c) => c.id === session.classroomId);
      beacons.push({ sessionId: session.id, classroomName: cls?.name ?? "Classroom", bleBeaconId: session.bleBeaconId });
    }
    if (beacons.length === 0) {
      beacons.push(
        { sessionId: "demo-session-1", classroomName: "CPSC 4140 — Software Engineering", bleBeaconId: "a1b2c3d4" },
        { sessionId: "demo-session-2", classroomName: "CPSC 3120 — Data Structures", bleBeaconId: "e5f6g7h8" },
      );
    }
    return { beacons };
  }

  // ── Student connects ────────────────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/connect", pathPart)) && method === "POST") {
    return { connected: true, sessionId: m.params.sessionId };
  }

  // ── Attendance snapshot ─────────────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/attendance", pathPart)) && method === "GET") {
    const session = store.sessions.get(m.params.sessionId);
    const cls = session ? store.classrooms.find((c) => c.id === session.classroomId) : store.classrooms[0];
    const students = (cls?.students ?? []).map((s) => {
      const att = session?.attendance.get(s.id);
      return { id: s.id, name: s.name, studentId: s.studentId, status: att?.status ?? "not-attending", timestamp: att?.timestamp };
    });
    return { students };
  }

  // ── Attendance update (single) ──────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/attendance/:studentId", pathPart)) && method === "PATCH") {
    const session = store.sessions.get(m.params.sessionId);
    const timestamp = new Date().toISOString();
    if (session) {
      session.attendance.set(m.params.studentId, { status: body.status, timestamp: body.status === "attending" ? timestamp : undefined });
    }
    return { studentId: m.params.studentId, status: body.status, timestamp, markedByTeacher: true };
  }

  // ── Code generation ─────────────────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/code/generate", pathPart)) && method === "POST") {
    const session = store.sessions.get(m.params.sessionId);
    const code = generateBubbleCode();
    const expiresAt = new Date(Date.now() + 600_000).toISOString();
    if (session) {
      session.codeSequence = code;
      session.codeExpiresAt = expiresAt;
    }
    attemptsBySession.delete(m.params.sessionId);
    return { codeSequence: code, expiresAt };
  }

  // ── Code retrieval ──────────────────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/code", pathPart)) && method === "GET") {
    const session = store.sessions.get(m.params.sessionId);
    if (session) return { codeSequence: session.codeSequence, expiresAt: session.codeExpiresAt };
    const code = generateBubbleCode();
    return { codeSequence: code, expiresAt: new Date(Date.now() + 600_000).toISOString() };
  }

  // ── Code verification (student) ─────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/code/verify", pathPart)) && method === "POST") {
    const session = store.sessions.get(m.params.sessionId);
    const attempts = (attemptsBySession.get(m.params.sessionId) ?? 0) + 1;
    attemptsBySession.set(m.params.sessionId, attempts);

    if (attempts > 3) throw new ApiError(429, "Too many attempts. Please wait for a new code.");

    const inputSeq: number[] = body.sequence ?? [];
    const correct =
      inputSeq.length === STUDENT_CORRECT_SEQUENCE.length &&
      inputSeq.every((v, i) => v === STUDENT_CORRECT_SEQUENCE[i]);

    if (correct) return { correct: true, message: "Attendance recorded" };
    return { correct: false, attemptsRemaining: 3 - attempts };
  }

  // ── QR URL ──────────────────────────────────────────────────────────────
  if ((m = matchRoute("/api/sessions/:sessionId/qr-url", pathPart)) && method === "GET") {
    return { url: `${window.location.origin}/join/mock-qr-token`, expiresAt: new Date(Date.now() + 14400_000).toISOString() };
  }

  // ── Join via token ──────────────────────────────────────────────────────
  if ((m = matchRoute("/api/join/:token", pathPart)) && method === "POST") {
    return { connected: true, sessionId: "demo-session-1", classroomName: "CPSC 4140 — Software Engineering" };
  }

  // ── Analytics summary ───────────────────────────────────────────────────
  if ((m = matchRoute("/api/classrooms/:classroomId/analytics/summary", pathPart)) && method === "GET") {
    const cls = store.classrooms.find((c) => c.id === m!.params.classroomId);
    return {
      attendanceRate: 87.5,
      attendanceRateChange: 2.3,
      totalStudents: cls?.students.length ?? 8,
      lateArrivals: 2,
      avgStudentsPerSession: 6.8,
      atRiskCount: 1,
      consecutiveAbsences: 1,
      checkInVelocityMedian: 45,
    };
  }

  // ── Analytics trends ────────────────────────────────────────────────────
  if ((m = matchRoute("/api/classrooms/:classroomId/analytics/trends", pathPart)) && method === "GET") {
    return {
      attendanceTrend: [
        { date: "Mar 3", rate: 75 },
        { date: "Mar 5", rate: 82 },
        { date: "Mar 10", rate: 88 },
        { date: "Mar 12", rate: 85 },
        { date: "Mar 17", rate: 91 },
        { date: "Mar 19", rate: 78 },
        { date: "Mar 24", rate: 88 },
        { date: "Mar 26", rate: 92 },
        { date: "Mar 31", rate: 87 },
        { date: "Apr 2", rate: 90 },
        { date: "Apr 7", rate: 85 },
        { date: "Apr 9", rate: 94 },
        { date: "Apr 14", rate: 88 },
      ],
      sessionComparison: [
        { session: "2026-W10", attended: 32, total: 40 },
        { session: "2026-W11", attended: 35, total: 40 },
        { session: "2026-W12", attended: 38, total: 40 },
        { session: "2026-W13", attended: 30, total: 40 },
        { session: "2026-W14", attended: 36, total: 40 },
        { session: "2026-W15", attended: 37, total: 40 },
      ],
    };
  }

  // ── Analytics students ──────────────────────────────────────────────────
  if ((m = matchRoute("/api/classrooms/:classroomId/analytics/students", pathPart)) && method === "GET") {
    const filter = query.filter as string;
    const cls = store.classrooms.find((c) => c.id === m!.params.classroomId) ?? store.classrooms[0];
    const allStudents = cls.students.map((s, i) => {
      const rate = 60 + Math.round(Math.random() * 35);
      return {
        id: s.id,
        name: s.name,
        studentId: s.studentId,
        meta: filter === "late" ? `+${2 + i} min` : filter === "consecutive" ? `${i < 2 ? 3 : 2} in a row` : `${rate}%`,
        badge: filter === "atRisk" ? `${Math.round(75 - rate)}% below threshold` : filter === "consecutive" ? "Last seen Apr 7" : filter === "late" ? `${2 + i} min late` : rate >= 85 ? "Excellent" : rate < 75 ? "At-Risk" : "Good",
        cumulativeRate: rate,
      };
    });
    const filtered =
      filter === "total" ? allStudents
        : filter === "late" ? allStudents.slice(0, 2)
          : filter === "atRisk" ? allStudents.filter((s) => s.cumulativeRate < 75)
            : filter === "consecutive" ? allStudents.slice(0, 2)
              : allStudents;
    return { students: filtered };
  }

  throw new ApiError(404, `Mock: no handler for ${method} ${pathPart}`);
}

// ---------------------------------------------------------------------------
// Public API – same signature as original, but hits the mock layer
// ---------------------------------------------------------------------------

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function api<T>(path: string, init: RequestInit = {}, _token?: string): Promise<T> {
  await delay(150 + Math.random() * 250);
  return mockFetch(path, init) as Promise<T>;
}
