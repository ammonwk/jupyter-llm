# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Frontend (Root Directory)
```bash
npm run dev        # Start Vite development server (auto-refreshes on changes)
npm run build      # TypeScript check + production build
npm run lint       # Run ESLint checks
npm run preview    # Preview production build locally
```

### Backend Service
```bash
cd service
npm run dev        # Start backend with hot-reloading (ts-node-dev)
npm run build      # Compile TypeScript to dist/
npm run start      # Run production server from compiled code
```

## Architecture Overview

This is a React + Vite frontend with an Express backend service, designed to build a Jupyter-like notebook for prompt engineering workflows.

### Key Architectural Decisions

1. **Frontend Proxy**: Vite dev server proxies `/api` requests to `http://localhost:3000` (configured in vite.config.ts)
2. **TypeScript Configuration**: Multiple tsconfig files serve different purposes:
   - `tsconfig.json`: Main config with path aliases (`@/*` maps to `src/*`)
   - `tsconfig.app.json`: Frontend application code
   - `tsconfig.node.json`: Node/Vite configuration files
3. **Backend Service**: Express server on port 3000 with comprehensive security middleware (Helmet, CORS, rate limiting)
4. **No Testing Framework**: Currently no test runner is configured - tests need to be set up if required

### Project Goals (from instructions.md)

Building a Jupyter-style notebook for AI prompt engineering with:
- Visual prompt chain construction
- Multi-step AI workflow management  
- Git-like version control for prompts
- A/B testing for prompt variations
- LLM API integration

### Important Development Notes

- The backend serves the frontend build from `/public` in production
- Environment variables are managed with dotenv
- Strict TypeScript is enabled - ensure all types are properly defined
- Currently using React 19.1.0 with latest Vite (6.3.5)