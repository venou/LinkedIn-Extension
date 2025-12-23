const { Sequelize, DataTypes } = require("sequelize");

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: "./database.sqlite",
  logging: false,
});

const LinkedInProfile = sequelize.define(
  "LinkedInProfile",
  {
    name: { type: DataTypes.STRING, allowNull: false },
    url: { type: DataTypes.STRING, allowNull: false, unique: true },

    bio_line: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    about: { type: DataTypes.TEXT, allowNull: true },
    bio: { type: DataTypes.TEXT, allowNull: true },
    location: { type: DataTypes.STRING, allowNull: true },
    follower_count: { type: DataTypes.INTEGER, defaultValue: 0 },
    connection_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  },
  {
    tableName: "linkedin_profiles",
    timestamps: true,
  }
);

module.exports = { sequelize, LinkedInProfile };
