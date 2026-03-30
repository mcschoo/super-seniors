import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const CLASSROOMS = [
  {
    name: "REAL - CPSC4140 Live Classroom",
    students: [
      { name: "Michael Schoonmaker", studentId: "CS2024001" },
    ],
  },
  {
    name: "MOCK - Demo Practice Classroom",
    students: [
      { name: "Michael Schoonmaker", studentId: "CS2024001" },
      { name: "Elnur Gasimov", studentId: "CS2024002" },
      { name: "Kyle Scannell", studentId: "CS2024003" },
      { name: "Andrew Hwang", studentId: "CS2024004" },
    ],
  },
];

async function main() {
  console.log("Seeding database...");

  const teacherPassword = await bcrypt.hash("teacher123", 12);
  const studentPassword = await bcrypt.hash("student123", 12);

  const teacher = await prisma.user.upsert({
    where: { username: "teacher" },
    update: {},
    create: {
      username: "teacher",
      password: teacherPassword,
      role: "TEACHER",
      name: "Demo Teacher",
    },
  });
  console.log(`  Teacher: ${teacher.username} (${teacher.id})`);

  // Reset this teacher's classroom graph so seed output is deterministic.
  await prisma.$transaction([
    prisma.attendance.deleteMany({ where: { session: { classroom: { teacherId: teacher.id } } } }),
    prisma.session.deleteMany({ where: { classroom: { teacherId: teacher.id } } }),
    prisma.enrollment.deleteMany({ where: { classroom: { teacherId: teacher.id } } }),
    prisma.classroom.deleteMany({ where: { teacherId: teacher.id } }),
  ]);

  for (const cls of CLASSROOMS) {
    const classroom = await prisma.classroom.create({
      data: { name: cls.name, teacherId: teacher.id },
    });
    console.log(`  Classroom: ${classroom.name}`);

    for (const s of cls.students) {
      const student = await prisma.user.upsert({
        where: { username: s.studentId },
        update: { name: s.name, role: "STUDENT", studentId: s.studentId },
        create: {
          username: s.studentId,
          password: studentPassword,
          role: "STUDENT",
          name: s.name,
          studentId: s.studentId,
        },
      });

      await prisma.enrollment.create({
        data: { studentId: student.id, classroomId: classroom.id },
      });
    }
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
