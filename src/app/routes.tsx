import { createBrowserRouter } from "react-router";
import { RootLayout } from "./components/RootLayout";
import { RoleSelection } from "./components/RoleSelection";
import { StudentFlow } from "./components/StudentFlow";
import { TeacherFlow } from "./components/TeacherFlow";
import { JoinSession } from "./components/JoinSession";

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    children: [
      {
        path: "/",
        Component: RoleSelection,
      },
      {
        path: "/student",
        Component: StudentFlow,
      },
      {
        path: "/teacher",
        Component: TeacherFlow,
      },
      {
        path: "/join/:token",
        Component: JoinSession,
      },
    ],
  },
]);
