# Web Jarvis

Web Jarvis is an autonomous AI agent designed for the Gemini Live Agent Challenge. It features a modern, responsive React frontend interface and a Node.js Express backend powered by Puppeteer for headless browser automation and the official Google Gemini SDK for LLM-driven intelligence.

## Project Structure

- `/frontend` - A React application initialized with Vite, styled with Tailwind CSS v4, and using Axios for API communication.
- `/backend` - A Node.js Express server incorporating Puppeteer for browser automation and `@google/genai` for Gemini integration.

## Getting Started

### Prerequisites
- Node.js (v18 or higher recommended)
- A Gemini API Key

### Backend Setup

1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   cp .env.example .env
   # Edit .env and set GEMINI_API_KEY=your_key_here
   ```
4. Start the backend server:
   ```bash
   node server.js
   ```
   *The server runs on port 5000 by default.*

### Frontend Setup

1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The frontend runs on port 5173 by default.* Open [http://localhost:5173](http://localhost:5173) in your browser.

## Features

- **Sleek UI**: Premium dark mode design with glassmorphism and subtle animations.
- **Agent Communication**: Interface built to handle complex instructions and visually relay the autonomous browsing process.
- **Headless Browser Capability**: Integrated Puppeteer ready to navigate and interact with the web directly from backend prompts.
