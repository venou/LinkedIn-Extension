# LinkedIn Automation Suite

A Chrome Extension (Manifest V3) with Node.js backend for LinkedIn profile scraping and feed engagement automation.

## 🚀 Features

### Chrome Extension
1. **Current Tab Title** - Retrieve and display the active tab's title
2. **LinkedIn Profile Scraping** - Extract profile data from multiple LinkedIn profiles
3. **LinkedIn Feed Engagement** - Automated likes and comments on LinkedIn feed

### Backend API
- Store scraped LinkedIn profiles in a database
- RESTful API with full CRUD operations
- Support for SQLite, PostgreSQL, and MySQL

## 📋 Prerequisites

- Node.js (v14 or higher)
- Chrome Browser
- LinkedIn account (manual login required)

## 🛠️ Installation

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure database (optional):
   - By default, uses SQLite (no configuration needed)
   - To use PostgreSQL or MySQL, edit `models/index.js`

4. Start the server:
```bash
npm start
```

The server will run on `http://localhost:3000`

### Chrome Extension Setup

1. Open Chrome and navigate to `chrome://extensions/`

2. Enable "Developer mode" (toggle in top-right corner)

3. Click "Load unpacked"

4. Select the extension directory containing `manifest.json`

5. The extension icon should appear in your Chrome toolbar

## 📖 Usage

### 1. Get Current Tab Title
- Click the extension icon to open the popup
- Click "Get Current Tab Title"
- The title of the active tab will be displayed

### 2. LinkedIn Profile Scraping

**Important**: You must be logged into LinkedIn before starting.

1. Log into LinkedIn manually in Chrome
2. Click the extension icon
3. In the "LinkedIn Profile Scraping" section:
   - Paste LinkedIn profile URLs (comma-separated, minimum 3)
   - Example: `https://linkedin.com/in/user1, https://linkedin.com/in/user2, https://linkedin.com/in/user3`
4. Click "Start Profile Scraping"
5. The extension will:
   - Open each profile in a new tab
   - Extract profile data
   - Send data to the backend API
   - Show progress in the popup
   - Close the tab and move to the next

**Extracted Data:**
- Name
- Location
- About
- Bio
- Bio line / headline
- Follower count
- Connection count

### 3. LinkedIn Feed Engagement

**Important**: You must be logged into LinkedIn before starting.

1. Log into LinkedIn manually in Chrome
2. Click the extension icon
3. In the "LinkedIn Feed Engagement" section:
   - Enter the number of posts to like
   - Enter the number of posts to comment on
   - Both values must be greater than 0
4. Click "Start Feed Engagement" (enabled when inputs are valid)
5. The extension will:
   - Navigate to LinkedIn feed
   - Randomly like posts until target reached
   - Randomly comment "CFBR" on posts until target reached
   - Add random delays between actions
   - Show live counters in the popup

## 🔌 API Endpoints

### POST /profiles
Create a new LinkedIn profile

**Request Body:**
```json
{
  "name": "John Doe",
  "url": "https://linkedin.com/in/johndoe",
  "about": "About text...",
  "bio": "Bio text...",
  "location": "San Francisco, CA",
  "follower_count": 500,
  "connection_count": 500,
  "bio_line": "Software Engineer at Company"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Profile created successfully",
  "data": { ... }
}
```

### GET /profiles
Get all profiles with pagination

**Query Parameters:**
- `page` (default: 1)
- `limit` (default: 50)
- `search` (optional)

**Response:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 50,
    "totalPages": 2
  }
}
```

### GET /profiles/:id
Get a single profile by ID

### DELETE /profiles/:id
Delete a profile by ID

### GET /health
Health check endpoint

## ⚙️ Configuration

### Database Configuration

Edit `models/index.js` to change database:

**SQLite (default):**
```javascript
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './database.sqlite'
});
```

**PostgreSQL:**
```javascript
const sequelize = new Sequelize({
  dialect: 'postgres',
  host: 'localhost',
  port: 5432,
  database: 'linkedin_automation',
  username: 'your_username',
  password: 'your_password'
});
```

**MySQL:**
```javascript
const sequelize = new Sequelize({
  dialect: 'mysql',
  host: 'localhost',
  port: 3306,
  database: 'linkedin_automation',
  username: 'your_username',
  password: 'your_password'
});
```

### Backend URL Configuration

If running the backend on a different port or host, edit `background.js`:

```javascript
const API_BASE_URL = 'http://localhost:3000'; // Change this
```

## 🏗️ Project Structure

```
linkedin-automation/
├── extension/
│   ├── manifest.json          # Extension configuration
│   ├── popup.html             # Popup UI
│   ├── popup.js               # Popup logic
│   ├── background.js          # Service worker
│   ├── content.js             # Content script
│   └── icons/                 # Extension icons
├── backend/
│   ├── server.js              # Express server
│   ├── models/
│   │   └── index.js           # Sequelize models
│   ├── package.json           # Dependencies
│   └── database.sqlite        # SQLite database (auto-generated)
└── README.md
```

## ⚠️ Important Notes

### Safety & Best Practices
- **Manual login only** - No credential automation
- **Random delays** - Between 2-5 seconds to mimic human behavior
- **Rate limiting** - Controlled interaction speed
- **Error handling** - Graceful failure with proper error messages
- **Safe stop conditions** - No infinite loops

### LinkedIn Terms of Service
This tool is for educational purposes. Using automation tools may violate LinkedIn's Terms of Service. Use responsibly and at your own risk.

### Limitations
- Requires manual login to LinkedIn
- Profile scraping depends on LinkedIn's current DOM structure
- Feed engagement limited by available posts
- No captcha bypass (intentional for ethical reasons)

## 🐛 Troubleshooting

### Extension not working
1. Ensure you're logged into LinkedIn
2. Check console for errors (F12 → Console)
3. Reload the extension from `chrome://extensions/`

### Backend connection errors
1. Verify backend is running on `http://localhost:3000`
2. Check CORS configuration
3. Verify database connection

### Profile data not extracting
1. LinkedIn may have changed their DOM structure
2. Check browser console for errors
3. Ensure profile page has fully loaded

### Feed engagement not working
1. Ensure you're on the LinkedIn feed page
2. Check if posts are visible and interactive
3. Look for console errors

## 📝 License

MIT License - See LICENSE file for details

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## ⚖️ Disclaimer

This tool is provided for educational purposes only. The authors are not responsible for any misuse or violation of LinkedIn's Terms of Service. Always use automation tools responsibly and ethically.