# ERPSchoool — LMS & School ERP

A multi-platform school management system for campus administration, teaching staff, students, and school administrators. This repository preserves the complete Git history from [ERP-System-Sap](https://github.com/hassanshah09/ERP-System-Sap).

## Features

- Student and teacher attendance, leave requests, and notifications
- Student rosters, classes, teacher allocation, and multi-school administration
- Fees, exams, timetables, announcements, and academic analytics
- Web portal with offline support, plus Android and Electron desktop apps
- TypeScript backend with Node.js and Cloudflare Worker deployment options

## Technology

TypeScript, Vite, Node.js/Express, Cloudflare Workers, Firebase, Kotlin/Jetpack Compose, and Electron.

## Getting started

Requirements: Node.js and Bun.

```sh
bun install
bun run dev
```

The development server is defined by the `dev` script in `package.json`. Review `.env.example` and configure the required environment variables for your setup before running the application. For a production build, use `bun run build`.

## Project structure

- `src/` — web portal and frontend code
- `server/` — shared API and backend services
- `mobile-android-kotlin/` — Android application
- `desktop-app/` — Electron desktop wrapper
- `worker.ts` — Cloudflare Worker entry point

## History

The complete source commit history, including the original branch history, is retained in this repository. This README was added after importing that history.
