# BriefReady

### AI-Powered Smart Requirement Analysis

BriefReady helps transform vague client requests into clear, structured, and actionable project briefs. It identifies confirmed requirements, unclear requirements, missing decisions, and vague wording so teams can understand what needs clarification before starting development.

**Live Application:** https://briefready-wheat.vercel.app/  
**GitHub Repository:** https://github.com/sratharv/BriefReady

## Features

- **AI-Powered Requirement Analysis:** Uses Google Gemini to analyse client project requests.
- **Requirement Classification:** Organizes findings into confirmed, unclear, missing decisions, and vague wording.
- **Answer and Update:** Allows users to answer clarification questions and update the project brief.
- **Source Highlighting:** Displays the original client phrase or answer supporting each confirmed requirement.
- **Download Project Brief:** Allows users to download the generated project brief.
- **Saved History:** Saves recent briefs in browser local storage and allows users to reopen or delete them.
- **Input Validation:** Handles empty and excessively long project requests.
- **Editable Project Brief:** Provides an editable area for refining the project brief.

## Technology Stack

### Frontend
- React 19
- Vite 8
- JavaScript
- Lucide React

### Backend
- Node.js
- Express 5
- Google Gemini API
- Google GenAI SDK
- CORS
- dotenv

## Project Structure

```text
BriefReady/
├── backend/
│   ├── server.js
│   ├── package.json
│   └── .env
├── src/
│   ├── App.jsx
│   ├── App.css
│   └── ...
├── index.html
├── package.json
└── README.md
```

## Installation and Setup

### Prerequisites
- Node.js
- npm
- Google Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/sratharv/BriefReady.git
cd BriefReady
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd backend
npm install
```

### 4. Configure environment variables

Create a `.env` file inside the `backend` folder:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Do not commit your API key or share it publicly.

### 5. Start the backend

From the `backend` folder, run:

```bash
npm start
```

The backend runs on:

`http://localhost:5000`

### 6. Configure the frontend API URL

Create a `.env` file in the project root:

```env
VITE_API_URL=http://localhost:5000
```

### 7. Start the frontend

Open a second terminal in the project root and run:

```bash
npm run dev
```

Open the local URL displayed by Vite, usually:

`http://localhost:5173`

## Technical Architecture

1. The user enters a client's project request in the React frontend.
2. The frontend sends the request to the Express backend through the analysis API.
3. The backend processes the request using the Google Gemini API.
4. The analysis is returned to the frontend and organized into requirement categories.
5. Users can answer clarification questions to update the project brief.
6. The application displays source references and provides download functionality.
7. Recent briefs are stored in browser local storage for reopening after refresh.

## Deployment

- **Frontend:** Vercel
- **Backend:** Render
- **AI Service:** Google Gemini API

Production environment variables must be configured in the respective deployment platforms.

## Important Round 2 Improvements

1. **Answer and Update:** Users can answer clarification questions, and the brief updates with newly confirmed information.
2. **Source Highlighting:** Confirmed requirements display the client message or answer from which they were identified.
3. **Download and Saved History:** Users can download project briefs and reopen saved briefs from browser history.

## Testing

The following application journeys were tested:

- Requirement analysis using an e-commerce example.
- Classification of confirmed, unclear, missing, and vague requirements.
- Handling duplicate requirement classifications.
- Answering clarification questions and updating the brief.
- Source highlighting for original client requests and client answers.
- Downloading the generated project brief.
- Saving and reopening briefs through History.
- Refresh persistence of saved briefs.
- Empty request validation.
- Request length validation for inputs exceeding the limit.

## Future Roadmap

- Improve requirement extraction and classification accuracy.
- Add more export formats such as PDF and DOCX.
- Introduce user accounts and cloud-based project history.
- Support collaborative brief reviews.
- Add project templates for different industries.
- Improve design preference clarification.
- Add integrations with project management tools.

## Team

**Duo 404**

**Project:** BriefReady

*Make uncertainty visible. Ask before assuming.*
