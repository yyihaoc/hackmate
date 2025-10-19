# HackMate 🚀

Your AI-powered hackathon team that actually builds things.

HackMate is a web application where you input a project idea and instantly get 3 AI teammates - a Product Manager, Designer, and Developer - who collaborate in real-time to plan, design, and build your project. Watch them discuss, iterate, and create deliverables while you can jump in anytime to guide the conversation.

## Features

- **3 Specialized AI Teammates**: Each with distinct personalities and expertise
  - **Alex (Product Manager)**: Strategic, user-focused, defines requirements
  - **Maya (Designer)**: Creative, UX-focused, thinks about user flows
  - **Sam (Developer)**: Technical, implementation-focused, considers best practices

- **Real-time Collaboration**: Watch your AI team discuss and build in round-robin conversations
- **Interactive Progress Tracking**: See deliverables being created in real-time
- **User Intervention**: Jump into conversations anytime to guide direction
- **Sleek UI**: Modern, intuitive interface showing collaboration flow

## Quick Start

### Prerequisites

- Node.js 18+ 
- OpenAI API key

### Setup

1. **Clone and install dependencies:**
```bash
git clone <your-repo>
cd HackMate
npm install
```

2. **Set up environment variables:**
```bash
cp .env.local.example .env.local
```

Edit `.env.local` and add your OpenAI API key:
```
OPENAI_API_KEY=your_openai_api_key_here
```

3. **Run the development server:**
```bash
npm run dev
```

4. **Open your browser:**
Visit [http://localhost:3000](http://localhost:3000)

## How to Use

1. **Start a Project**: Enter your project name and detailed description
2. **Watch the Magic**: Your AI team will start discussing the project
3. **Guide the Conversation**: Jump in anytime with your input
4. **Track Progress**: See deliverables and progress in real-time
5. **Iterate**: Let the team refine and improve based on feedback

## Project Structure

```
src/
├── app/                 # Next.js app router
├── components/          # React components
│   ├── AgentCard.tsx   # Individual agent display
│   ├── ChatMessage.tsx # Chat message component
│   ├── ChatPanel.tsx   # Main chat interface
│   ├── ProjectSetup.tsx # Initial project setup
│   └── TeamPanel.tsx   # Team overview sidebar
├── hooks/              # Custom React hooks
│   └── useDiscussion.ts # Discussion flow logic
├── lib/                # Utilities and configs
│   ├── agents.ts       # Agent definitions and prompts
│   └── openai.ts       # OpenAI integration
├── store/              # State management
│   └── chatStore.ts    # Zustand store for chat state
└── types/              # TypeScript type definitions
    └── index.ts        # Main type definitions
```

## Tech Stack

- **Frontend**: Next.js 15, React, TypeScript
- **Styling**: Tailwind CSS, Framer Motion
- **State Management**: Zustand
- **AI**: OpenAI GPT-4
- **Icons**: Lucide React

## Development

### Build for production:
```bash
npm run build
```

### Run linting:
```bash
npm run lint
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use this for your own projects!

---

Built with ❤️ for hackathon enthusiasts who want AI teammates that actually ship.
