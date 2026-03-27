import { Outlet } from "react-router";
import { LogoHomeButton } from "./LogoHomeButton";

export function RootLayout() {
  return (
    <>
      <LogoHomeButton />
      <Outlet />
    </>
  );
}
