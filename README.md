# Jupyter LLM - AI Prompt Engineering Notebook

A Jupyter-style notebook specifically designed for prompt engineering workflows, where users can visually construct multi-step AI pipelines with seamless integration between LLM prompts and Python code execution.

![License](https://img.shields.io/badge/license-All%20Rights%20Reserved-red.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)
![React](https://img.shields.io/badge/React-19.1-61dafb.svg)
![Python](https://img.shields.io/badge/Python-Pyodide-3776ab.svg)

## 🎯 Overview

Jupyter LLM is a revolutionary notebook environment that combines the power of Large Language Models with traditional Python code execution. Think of it as Jupyter but for AI pipelines instead of just data science. Each cell can execute LLM API calls that reference outputs from previous cells, creating powerful multi-step prompt chains with visual workflow construction.

### Key Features

- **🔗 Multi-Step Prompt Chains**: Build complex workflows like "extract → transform → summarize → generate" with automatic variable passing
- **🐍 Python Integration**: Execute real Python code in the browser using Pyodide, with seamless variable sharing between LLM and Python cells
- **📊 Visual Pipeline Builder**: Construct AI workflows visually with an intuitive notebook interface
- **💾 Smart Persistence**: MongoDB-backed storage with auto-save functionality
- **🌐 Share & Collaborate**: Public notebook sharing with unique URLs
- **📚 Template Library**: 10+ pre-built workflow templates across marketing, research, development, and more
- **📤 Export Options**: Export to JSON, PDF, CSV, or Jupyter Notebook (.ipynb) with LLM calls converted to Python code
- **⚡ Real-time Execution**: Stream LLM responses with live output updates
- **🎨 Rich Content Support**: Markdown cells with full formatting support

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- MongoDB instance (local or cloud)
- OpenRouter API key for LLM access

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd jupyter-llm
```

2. Install dependencies:
```bash
npm install
cd service && npm install && cd ..
```

3. Set up environment variables:
```bash
# In service/.env
MONGODB_URI=mongodb://localhost:27017/jupyter-llm
OPENROUTER_API_KEY=your-api-key-here
PORT=8007
FRONTEND_URL=http://localhost:5173
```

4. Start the development servers:
```bash
# Terminal 1 - Backend
cd service && npm run dev

# Terminal 2 - Frontend
npm run dev
```

5. Open http://localhost:5173 in your browser

## 💡 Usage Examples

### Basic Prompt Chain
```markdown
# Cell 1 (Prompt)
Extract the key themes from this product review:
"The new iPhone is amazing but expensive..."

# Cell 2 (Python)
themes = notebook_vars['output_1']
word_count = len(themes.split())
print(f"Found {word_count} words in themes")

# Cell 3 (Prompt)
Based on these themes: {{output_1}}
Generate a marketing campaign targeting budget-conscious consumers
```

### Data Analysis Pipeline
```python
# Cell 1 (Python)
import pandas as pd
data = pd.read_csv('sales.csv')
summary = data.describe()
notebook_vars['sales_summary'] = summary.to_string()

# Cell 2 (Prompt)
Analyze this sales data and provide insights:
{{sales_summary}}

# Cell 3 (Python)
insights = notebook_vars['output_2']
# Process insights further...
```

## 🏗️ Architecture

### Frontend (React + TypeScript)
- **State Management**: Zustand for global state
- **UI Components**: Custom component library with Tailwind CSS
- **Code Execution**: Pyodide for browser-based Python runtime
- **Real-time Updates**: Server-Sent Events for streaming LLM responses

### Backend (Express + TypeScript)
- **API**: RESTful endpoints for notebook operations
- **Database**: MongoDB for notebook persistence
- **LLM Integration**: OpenRouter API for model access
- **Export Engine**: Puppeteer for PDF generation

### Key Technologies
- React 19.1.0 with TypeScript
- Vite for blazing fast builds
- Express.js backend
- MongoDB for data persistence
- Pyodide for Python execution
- OpenRouter for LLM access
- Tailwind CSS for styling

## 📦 Features in Detail

### Variable System
- **Prompt Cells**: Use `{{variable_name}}` syntax to reference outputs
- **Python Cells**: Access via `notebook_vars` dictionary
- **Automatic Updates**: Variables propagate through the notebook

### Template Library
Pre-built workflows for:
- Product Review Analysis
- Content Generation Pipeline
- Data Extraction & Cleaning
- Customer Support Automation
- Research Paper Summarization
- Code Documentation Generator
- A/B Testing Copy Creation
- Email Campaign Optimization
- Technical Writing Assistant
- Social Media Strategy Builder

### Export Formats
- **JSON**: Raw notebook data for backup/import
- **PDF**: Formatted document with syntax highlighting
- **CSV**: Tabular data for spreadsheet analysis
- **Jupyter Notebook**: Convert LLM calls to executable Python code

## 🛠️ Development

### Project Structure
```
jupyter-llm/
├── src/                    # Frontend source
│   ├── components/         # React components
│   ├── services/          # API and Pyodide services
│   ├── stores/            # Zustand stores
│   └── types/             # TypeScript types
├── service/               # Backend source
│   ├── controllers/       # Express controllers
│   ├── routes/           # API routes
│   ├── services/         # Business logic
│   └── types/            # TypeScript types
└── dist/                  # Production build
```

### Building for Production
```bash
# Build both frontend and backend
npm run build
cd service && npm run build

# Start production server
cd service && npm start
```

## 🔒 Security

- API keys stored securely in environment variables
- MongoDB connection string protection
- CORS configuration for production
- Rate limiting on API endpoints
- Input sanitization for code execution

## 📄 License

Copyright © Ammon Kunzler 2025. All rights reserved.

This software and associated documentation files (the "Software") are proprietary and confidential. Unauthorized copying, modification, distribution, or use of this Software, in whole or in part, is strictly prohibited without prior written permission from the copyright holder.

## 🤝 Contributing

This is a proprietary project. Please contact the maintainers for contribution guidelines.

## 🐛 Known Issues

- Pyodide initialization takes 5-10 seconds on first load
- Large notebooks (>100 cells) may experience performance degradation
- Some Python packages not available in Pyodide environment

## 🚧 Roadmap

- [ ] Git-like version control for prompts
- [ ] A/B testing infrastructure for parallel execution
- [ ] Cost and performance tracking dashboard
- [ ] Enhanced variable system with type checking
- [ ] Collaborative editing capabilities
- [ ] Plugin system for custom cell types

---

Built with ❤️ for the prompt engineering community