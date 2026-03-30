import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const CLASSROOMS = [
  {
    name: "Computer Science 101",
    students: [
      { name: "Emma Johnson", studentId: "CS2024001" },
      { name: "Liam Smith", studentId: "CS2024002" },
      { name: "Olivia Williams", studentId: "CS2024003" },
      { name: "Noah Brown", studentId: "CS2024004" },
      { name: "Ava Davis", studentId: "CS2024005" },
      { name: "Ethan Martinez", studentId: "CS2024006" },
    ],
  },
  {
    name: "Mathematics 201",
    students: [
      { name: "Sophia Garcia", studentId: "MA2024007" },
      { name: "Mason Rodriguez", studentId: "MA2024008" },
      { name: "Isabella Wilson", studentId: "MA2024009" },
      { name: "James Anderson", studentId: "MA2024010" },
      { name: "Mia Thomas", studentId: "MA2024011" },
    ],
  },
  {
    name: "Physics 301",
    students: [
      { name: "Alexander Taylor", studentId: "PH2024012" },
      { name: "Charlotte Moore", studentId: "PH2024013" },
      { name: "Benjamin Lee", studentId: "PH2024014" },
      { name: "Amelia Harris", studentId: "PH2024015" },
      { name: "Lucas Martin", studentId: "PH2024016" },
      { name: "Harper Clark", studentId: "PH2024017" },
      { name: "Henry Lewis", studentId: "PH2024018" },
    ],
  },
  {
    name: "English Literature 102",
    students: [
      { name: "Evelyn Walker", studentId: "EN2024019" },
      { name: "Sebastian Hall", studentId: "EN2024020" },
      { name: "Aria Young", studentId: "EN2024021" },
      { name: "Jack Allen", studentId: "EN2024022" },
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

  for (const cls of CLASSROOMS) {
    const classroom = await prisma.classroom.create({
      data: { name: cls.name, teacherId: teacher.id },
    });
    console.log(`  Classroom: ${classroom.name}`);

    for (const s of cls.students) {
      const student = await prisma.user.upsert({
        where: { username: s.studentId },
        update: {},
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
