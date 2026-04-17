
# BLE Attendance System — UI Wireframe
Interactive UI prototype for WOz user testing. Runs entirely client-side with mock data — no backend, database, or WebSocket server required.

## Running the prototype

Run `npm i` to install the dependencies.

Run `npm run dev` to start the dev server.

## Notes
- All API calls return mock data from an in-memory store (see `src/app/lib/api.ts`).
- Login accepts any username/password. Use a username containing "student" for the student flow, anything else for teacher.
- Mock classrooms and students are pre-seeded on page load.
- The server directory is not used by this wireframe.
