const mongoose = require("mongoose");

const menuItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    emoji: {
      type: String,
      default: "🍽",
    },

    // MAIN CATEGORY
    category: {
      type: String,
      enum: [
        "starters",
        "soups",
        "mains",
        "tandoor",
        "breads",
        "rice",
        "desserts",
        "drinks",
        "north indian",
        "south indian",
        "chinese",
        "italian",
        "continental",
        "fast food",
      ],
      required: true,
    },

    // CUISINE TYPE
    cuisine: {
      type: String,
      enum: [
        "north indian",
        "south indian",
        "chinese",
        "italian",
        "continental",
        "fast food",
      ],
    },

    tags: [
      {
        type: String,
      },
    ],

    isAvailable: {
      type: Boolean,
      default: true,
    },

    isPopular: {
      type: Boolean,
      default: false,
    },

    image: {
      type: String,
    },

    preparationTime: {
      type: Number,
      default: 20,
    },

    allergens: [
      {
        type: String,
      },
    ],

    nutritionInfo: {
      calories: Number,
      protein: Number,
      carbs: Number,
      fat: Number,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("MenuItem", menuItemSchema);
