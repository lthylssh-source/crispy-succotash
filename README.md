# ChatGPT 5.5 Clone

A local ChatGPT-style web app with a small Python proxy for real OpenAI API responses.

## Features

- ChatGPT-style responsive interface
- Conversation history in `localStorage`
- Theme toggle
- Model selector
- Real OpenAI responses through a local backend
- Copy and export chat actions

## Requirements

- Python 3.10+
- An OpenAI API key

## Run Locally

Open PowerShell in this folder and run:

```powershell
$env:OPENAI_API_KEY = "sk-your-key-here"
.\run.ps1
```

Then open:

```text
http://localhost:5173
```

## Files

- `index.html` - app markup
- `styles.css` - app styling
- `app.js` - chat UI and client logic
- `server.py` - local API proxy for OpenAI Responses API
- `run.ps1` - PowerShell launcher

## Security

Do not commit your real API key. Keep it in your terminal environment as `OPENAI_API_KEY`.
