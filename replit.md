# Dominoes - Online Multiplayer Game

## Overview

This is a full-stack multiplayer dominoes game built with React, Express, and WebSocket for real-time gameplay. Players can create public or private rooms, play with friends, and optionally organize into teams. The application features a modern UI with shadcn/ui components and Tailwind CSS styling, alongside 3D graphics capabilities using React Three Fiber.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- **Framework**: React 18 with TypeScript
- **Routing**: React Router for client-side navigation (Lobby → Room → Game)
- **State Management**: Zustand with middleware for global state
- **UI Components**: Radix UI primitives with shadcn/ui component library
- **Styling**: Tailwind CSS with custom theme configuration
- **3D Graphics**: React Three Fiber, Drei, and post-processing for potential 3D game elements
- **Build Tool**: Vite with custom configuration

**Key Design Decisions:**
- **Component-based architecture**: Modular UI components in `/client/src/components/ui`
- **Page-based routing**: Main pages (Lobby, Room, Game) in `/client/src/pages`
- **Real-time updates**: WebSocket integration for live game state synchronization
- **Local storage**: Persists player name and ID across sessions
- **Responsive design**: Mobile-first approach with custom mobile breakpoint hook

**State Management Strategy:**
- `useDominoes`: Manages game state, player info, room data, and WebSocket connection
- `useGame`: Controls game phase transitions (ready → playing → ended)
- `useAudio`: Handles sound effects and background music
- Zustand's `subscribeWithSelector` middleware enables reactive state updates

### Backend Architecture

**Technology Stack:**
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js for HTTP server
- **WebSocket**: ws library for real-time bidirectional communication
- **Build**: esbuild for production bundling

**Key Design Decisions:**
- **In-memory game state**: `GameManager` class manages all active rooms and player connections without database persistence
- **RESTful API**: HTTP endpoints for room creation, joining, and querying
- **WebSocket protocol**: Custom message types for game actions (place tile, ready up, assign teams)
- **Separation of concerns**: Routes, game logic, and storage layers are distinct modules

**API Structure:**
- HTTP endpoints handle initial room operations (create, join, list public rooms)
- WebSocket handles real-time game actions and state broadcasts
- Player connections tracked via Map structures for fast lookup

**Game Logic:**
- Room-based gameplay with support for 2-4 players
- Public/private room types
- Optional team mode (2v2)
- Turn-based tile placement with validation
- Automatic winner detection

### Data Storage Solutions

**Current Implementation:**
- **In-memory storage**: `MemStorage` class provides user CRUD operations
- **Session data**: Player IDs and room associations stored in Map structures
- **Client-side persistence**: LocalStorage for player name and ID

**Database Schema (Drizzle ORM configured but not actively used):**
- PostgreSQL dialect configured via Neon serverless driver
- Schema defined in `/shared/schema.ts` with users table
- Drizzle Kit configured for migrations in `/migrations` directory

**Rationale:**
- In-memory storage sufficient for real-time game sessions
- Database schema prepared for future user accounts and persistent data
- Shared schema types between client and server ensure type safety

### External Dependencies

**Database & ORM:**
- **Drizzle ORM**: Type-safe SQL query builder configured for PostgreSQL
- **@neondatabase/serverless**: PostgreSQL connection for serverless environments
- **connect-pg-simple**: PostgreSQL session store (available but not actively used)

**UI Libraries:**
- **Radix UI**: Comprehensive set of unstyled, accessible components (~30 primitives)
- **shadcn/ui**: Pre-built component patterns using Radix UI primitives
- **Tailwind CSS**: Utility-first CSS framework with custom design system
- **class-variance-authority**: Component variant styling
- **cmdk**: Command palette component

**3D Graphics:**
- **@react-three/fiber**: React renderer for Three.js
- **@react-three/drei**: Helper components and abstractions for R3F
- **@react-three/postprocessing**: Post-processing effects
- **vite-plugin-glsl**: GLSL shader support in Vite

**Data Fetching:**
- **@tanstack/react-query**: Server state management and caching

**Development Tools:**
- **Vite**: Fast development server with HMR
- **@replit/vite-plugin-runtime-error-modal**: Enhanced error display for Replit
- **TypeScript**: Type safety across entire stack

**Game Assets:**
- Support for GLTF/GLB 3D models
- Audio file support (MP3, OGG, WAV)

**Communication Protocol:**
- Custom WebSocket message format defined in `/shared/dominoes.ts`
- Zod schemas for runtime validation of game actions
- Type-shared interfaces between client and server