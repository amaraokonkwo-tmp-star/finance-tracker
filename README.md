# Finance Tracker API

Personal finance tracker REST API with JWT authentication.

## Quick Start

\`\`\`bash
cp .env.example .env
npm install
npm start
\`\`\`

## Auth Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh tokens |
| POST | `/api/auth/logout` | Logout |

## Test

\`\`\`bash
npm test
\`\`\`
