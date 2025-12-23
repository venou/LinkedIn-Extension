const express = require("express");
const cors = require("cors");
const { sequelize, LinkedInProfile } = require("./models");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    database: sequelize.authenticate() ? "connected" : "disconnected",
  });
});

// POST /profiles - Create a new LinkedIn profile
app.post("/profiles", async (req, res) => {
  try {
    const {
      name,
      url,
      about,
      bio,
      location,
      follower_count,
      connection_count,
      bio_line,
    } = req.body;

    // Validation
    if (!name || !url) {
      return res.status(400).json({
        error: "Name and URL are required fields",
      });
    }

    // Create profile
    const profile = await LinkedInProfile.create({
      name,
      url,
      about: about || null,
      bio: bio || null,
      location: location || null,
      follower_count: follower_count || 0,
      connection_count: connection_count || 0,
      bio_line: bio_line || null,
    });

    console.log(`✓ Profile created: ${name} (ID: ${profile.id})`);

    res.status(201).json({
      success: true,
      message: "Profile created successfully",
      data: profile,
    });
  } catch (error) {
    console.error("Error creating profile:", error);

    if (error.name === "SequelizeValidationError") {
      return res.status(400).json({
        error: "Validation error",
        details: error.errors.map((e) => e.message),
      });
    }

    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        error: "Profile with this URL already exists",
      });
    }

    res.status(500).json({
      error: "Internal server error",
      message: error.message,
    });
  }
});

// GET /profiles - Get all LinkedIn profiles
app.get("/profiles", async (req, res) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = search
      ? {
          [sequelize.Sequelize.Op.or]: [
            { name: { [sequelize.Sequelize.Op.iLike]: `%${search}%` } },
            { location: { [sequelize.Sequelize.Op.iLike]: `%${search}%` } },
          ],
        }
      : {};

    const { count, rows } = await LinkedInProfile.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [["createdAt", "DESC"]],
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching profiles:", error);
    res.status(500).json({
      error: "Internal server error",
      message: error.message,
    });
  }
});

// GET /profiles/:id - Get a single profile by ID
app.get("/profiles/:id", async (req, res) => {
  try {
    const profile = await LinkedInProfile.findByPk(req.params.id);

    if (!profile) {
      return res.status(404).json({
        error: "Profile not found",
      });
    }

    res.json({
      success: true,
      data: profile,
    });
  } catch (error) {
    console.error("Error fetching profile:", error);
    res.status(500).json({
      error: "Internal server error",
      message: error.message,
    });
  }
});

// DELETE /profiles/:id - Delete a profile
app.delete("/profiles/:id", async (req, res) => {
  try {
    const profile = await LinkedInProfile.findByPk(req.params.id);

    if (!profile) {
      return res.status(404).json({
        error: "Profile not found",
      });
    }

    await profile.destroy();

    res.json({
      success: true,
      message: "Profile deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting profile:", error);
    res.status(500).json({
      error: "Internal server error",
      message: error.message,
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Not found",
    path: req.path,
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({
    error: "Internal server error",
    message: err.message,
  });
});

// Initialize database and start server
async function startServer() {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log("✓ Database connection established successfully");

    // Sync models with database
    await sequelize.sync({ alter: true });
    console.log("✓ Database models synchronized");

    // Start server
    app.listen(PORT, () => {
      console.log(`\n🚀 Server running on http://localhost:${PORT}`);
      console.log(`📊 API Endpoints:`);
      console.log(`   POST   /profiles      - Create profile`);
      console.log(`   GET    /profiles      - Get all profiles`);
      console.log(`   GET    /profiles/:id  - Get single profile`);
      console.log(`   DELETE /profiles/:id  - Delete profile`);
      console.log(`   GET    /health        - Health check\n`);
    });
  } catch (error) {
    console.error("Unable to start server:", error);
    process.exit(1);
  }
}

startServer();
