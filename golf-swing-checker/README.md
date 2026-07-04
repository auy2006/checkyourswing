# Golf Swing Form Checker

A client-side web app that uses real-time pose detection to analyze golf swing form from your webcam or an uploaded video.

## Features

- **Live webcam** and **uploaded video** input
- **Iron** and **Driver** modes with different checkpoint thresholds
- Real-time **skeleton overlay** via MediaPipe Pose (33 landmarks)
- **Swing phase detection**: Address → Takeaway → Backswing → Downswing → Impact → Follow-through
- Pass/fail **checklist pills** overlaid on video per phase
- **Record & review** swings frame-by-frame with scrubber
- **Session scorecard** with numeric metrics (shoulder turn, hip-shoulder separation, etc.)
- **Swing history** stored in `localStorage` for comparing attempts

## Tech Stack

- React + Vite
- MediaPipe Pose (`@mediapipe/tasks-vision`)
- Tailwind CSS v4
- Canvas overlay for skeleton + checkpoints

## Getting Started

```bash
cd golf-swing-checker
npm install
npm run dev
```

Open the local URL shown in the terminal (usually `http://localhost:5173`). Allow camera access for webcam mode.

## Project Structure

| File | Purpose |
|------|---------|
| `src/App.jsx` | Mode toggle, input source, layout, session history |
| `src/PoseTracker.jsx` | Webcam/video handling + MediaPipe integration |
| `src/SwingAnalyzer.js` | Angle calculations and phase detection |
| `src/CheckpointOverlay.jsx` | Pass/fail pills over video |
| `src/swingChecks.js` | Iron vs driver threshold config |

## Important Notes

- Measurements are **2D approximations** from a single camera — useful for comparing your own swings, not lab-grade biomechanics.
- Swing phase detection uses wrist-height heuristics (v1) and may mis-segment unusual tempos.
- Webcam feed is mirrored for a natural feel; landmark math uses unmirrored coordinates.
- Thresholds in `swingChecks.js` can be tuned without changing analysis logic.

## Build

```bash
npm run build
npm run preview
```
