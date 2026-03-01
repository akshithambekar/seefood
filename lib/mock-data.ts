export type FoodCategory = {
  id: string
  name: string
}

export type CostTier = {
  name: string
  price: number
  description: string
}

export type FoodItem = {
  id: string
  restaurant: string
  dishName: string
  description: string
  price: number
  deliveryTime: number
  rating: number
  reviewCount: number
  dietary: string[]
  category: string
  image: string
  agentReasoning: string
  platform: "doordash" | "ubereats" | "grubhub"
  costTiers: CostTier[]
}

export type SavedAddress = {
  label: string
  address: string
}

export const categories: FoodCategory[] = [
  { id: "pizza", name: "Pizza" },
  { id: "sushi", name: "Sushi" },
  { id: "burgers", name: "Burgers" },
  { id: "thai", name: "Thai" },
  { id: "indian", name: "Indian" },
  { id: "mexican", name: "Mexican" },
  { id: "healthy", name: "Healthy" },
  { id: "ramen", name: "Ramen" },
  { id: "pasta", name: "Pasta" },
  { id: "poke", name: "Poke" },
]

export const foodItems: FoodItem[] = [
  {
    id: "1",
    restaurant: "Napoli's Fire",
    dishName: "Margherita Pizza",
    description:
      "Wood-fired pizza with San Marzano tomatoes, fresh mozzarella, basil, and extra virgin olive oil. Crispy thin crust baked at 900 degrees.",
    price: 18.5,
    deliveryTime: 25,
    rating: 4.8,
    reviewCount: 342,
    dietary: ["Vegetarian", "Halal"],
    category: "pizza",
    image: "/images/food-pizza.jpg",
    agentReasoning:
      "Authentic Neapolitan crust loved by 98% of reviewers, and the price-to-quality ratio beats every other pizza option within 2 miles.",
    platform: "doordash",
    costTiers: [
      { name: "Classic", price: 18.5, description: "10-inch margherita" },
      { name: "Large", price: 24.0, description: "14-inch with extra cheese" },
      {
        name: "Feast",
        price: 32.0,
        description: "14-inch + garlic knots + salad",
      },
    ],
  },
  {
    id: "2",
    restaurant: "Sakura Omakase",
    dishName: "Salmon Sushi Platter",
    description:
      "12-piece assorted sushi platter featuring Atlantic salmon nigiri, spicy salmon roll, and salmon sashimi with pickled ginger and wasabi.",
    price: 28.0,
    deliveryTime: 35,
    rating: 4.9,
    reviewCount: 521,
    dietary: ["Gluten-Free", "Kosher"],
    category: "sushi",
    image: "/images/food-sushi.jpg",
    agentReasoning:
      "Fish sourced daily from Tsukiji market suppliers — the fastest premium sushi delivery at 35 min.",
    platform: "ubereats",
    costTiers: [
      { name: "Standard", price: 28.0, description: "12-piece platter" },
      { name: "Deluxe", price: 42.0, description: "18-piece with tuna + eel" },
      {
        name: "Omakase",
        price: 65.0,
        description: "Chef's choice 24-piece with miso soup",
      },
    ],
  },
  {
    id: "3",
    restaurant: "Smash & Stack",
    dishName: "Double Smash Burger",
    description:
      "Two hand-smashed beef patties with American cheese, caramelized onions, pickles, and special sauce on a toasted brioche bun. Served with seasoned fries.",
    price: 16.0,
    deliveryTime: 20,
    rating: 4.7,
    reviewCount: 289,
    dietary: [],
    category: "burgers",
    image: "/images/food-burger.jpg",
    agentReasoning:
      "Smash technique creates an incredible crust, and fries are included at the base price — unlike most competitors.",
    platform: "grubhub",
    costTiers: [
      {
        name: "Single",
        price: 12.0,
        description: "One patty with fries",
      },
      {
        name: "Double",
        price: 16.0,
        description: "Two patties with fries",
      },
      {
        name: "Triple Stack",
        price: 20.0,
        description: "Three patties, bacon, fries + shake",
      },
    ],
  },
  {
    id: "4",
    restaurant: "Thai Orchid",
    dishName: "Pad Thai with Shrimp",
    description:
      "Classic pad thai with jumbo shrimp, rice noodles, egg, bean sprouts, crushed peanuts, and fresh lime. Wok-charred for authentic smokiness.",
    price: 19.0,
    deliveryTime: 30,
    rating: 4.6,
    reviewCount: 198,
    dietary: ["Gluten-Free"],
    category: "thai",
    image: "/images/food-thai.jpg",
    agentReasoning:
      "Wok hei (that smoky char) sets it apart from 3 other Thai spots nearby, with noticeably generous shrimp portions.",
    platform: "doordash",
    costTiers: [
      { name: "Regular", price: 19.0, description: "Standard portion" },
      {
        name: "Large",
        price: 25.0,
        description: "Extra shrimp + spring rolls",
      },
      {
        name: "Family",
        price: 38.0,
        description: "Double portion + 2 appetizers",
      },
    ],
  },
  {
    id: "5",
    restaurant: "Greenhouse Kitchen",
    dishName: "Power Green Bowl",
    description:
      "Quinoa base with mixed greens, avocado, roasted chickpeas, cherry tomatoes, cucumber, and tahini-lemon dressing. High protein, plant-based.",
    price: 15.5,
    deliveryTime: 20,
    rating: 4.5,
    reviewCount: 156,
    dietary: ["Vegan", "Gluten-Free", "Kosher"],
    category: "healthy",
    image: "/images/food-salad.jpg",
    agentReasoning:
      "Locally sourced organic ingredients and the highest protein content among vegan bowls nearby — 22g per serving.",
    platform: "ubereats",
    costTiers: [
      { name: "Bowl", price: 15.5, description: "Standard bowl" },
      {
        name: "Bowl + Protein",
        price: 19.5,
        description: "Add grilled tofu or chicken",
      },
      {
        name: "Meal Prep",
        price: 28.0,
        description: "Two bowls + smoothie",
      },
    ],
  },
  {
    id: "6",
    restaurant: "El Fuego Cantina",
    dishName: "Street Tacos Trio",
    description:
      "Three handmade corn tortilla tacos: carne asada, al pastor, and carnitas. Topped with fresh cilantro, white onion, and salsa verde.",
    price: 14.0,
    deliveryTime: 25,
    rating: 4.7,
    reviewCount: 231,
    dietary: ["Gluten-Free", "Halal"],
    category: "mexican",
    image: "/images/food-tacos.jpg",
    agentReasoning:
      "Tortillas made fresh in-house and al pastor marinated for 24 hours — under $5 per taco.",
    platform: "grubhub",
    costTiers: [
      { name: "Trio", price: 14.0, description: "3 tacos" },
      {
        name: "Fiesta",
        price: 22.0,
        description: "5 tacos + chips & guac",
      },
      {
        name: "Party Pack",
        price: 36.0,
        description: "8 tacos + sides + churros",
      },
    ],
  },
  {
    id: "7",
    restaurant: "Bombay Express",
    dishName: "Butter Chicken",
    description:
      "Tender chicken in a rich, creamy tomato-butter sauce with aromatic spices. Served with fragrant basmati rice and warm garlic naan.",
    price: 17.5,
    deliveryTime: 35,
    rating: 4.8,
    reviewCount: 412,
    dietary: [],
    category: "indian",
    image: "/images/food-curry.jpg",
    agentReasoning:
      "Sauce made from scratch daily with 18 spices, naan baked in a traditional tandoor — the most-reviewed Indian dish in your area.",
    platform: "doordash",
    costTiers: [
      {
        name: "Single",
        price: 17.5,
        description: "Curry + rice + 1 naan",
      },
      {
        name: "Combo",
        price: 24.0,
        description: "Curry + rice + 2 naan + samosa",
      },
      {
        name: "Royal",
        price: 35.0,
        description: "Curry + biryani + naan + appetizers + dessert",
      },
    ],
  },
  {
    id: "8",
    restaurant: "Tomo Ramen House",
    dishName: "Tonkotsu Ramen",
    description:
      "Rich pork bone broth simmered for 18 hours, thin noodles, chashu pork, soft-boiled egg, nori, and green onions. Deeply savory and satisfying.",
    price: 16.5,
    deliveryTime: 30,
    rating: 4.6,
    reviewCount: 267,
    dietary: [],
    category: "ramen",
    image: "/images/food-ramen.jpg",
    agentReasoning:
      "18-hour broth, fresh daily noodles — 94% of reviews specifically call out the perfectly soft-boiled egg.",
    platform: "ubereats",
    costTiers: [
      { name: "Regular", price: 16.5, description: "Standard bowl" },
      {
        name: "Loaded",
        price: 21.0,
        description: "Extra chashu + extra egg + corn",
      },
      {
        name: "Set Meal",
        price: 28.0,
        description: "Ramen + gyoza + edamame + drink",
      },
    ],
  },
  {
    id: "9",
    restaurant: "Trattoria Bella",
    dishName: "Truffle Fettuccine",
    description:
      "Hand-rolled fettuccine in a creamy parmesan truffle sauce with wild mushrooms and fresh herbs. Finished with shaved black truffle.",
    price: 24.0,
    deliveryTime: 35,
    rating: 4.7,
    reviewCount: 183,
    dietary: ["Vegetarian"],
    category: "pasta",
    image: "/images/food-pasta.jpg",
    agentReasoning:
      "Real truffle (not oil), hand-rolled pasta, and a porcini-shiitake-oyster mushroom medley set it apart from every other Italian spot nearby.",
    platform: "grubhub",
    costTiers: [
      { name: "Regular", price: 24.0, description: "Single portion" },
      {
        name: "Date Night",
        price: 42.0,
        description: "Two portions + bruschetta + tiramisu",
      },
      {
        name: "Italian Feast",
        price: 58.0,
        description: "Two pastas + antipasti + wine + dessert",
      },
    ],
  },
  {
    id: "10",
    restaurant: "Aloha Poke Co.",
    dishName: "Tuna Poke Bowl",
    description:
      "Sushi-grade ahi tuna on a base of sushi rice with avocado, edamame, seaweed salad, cucumber, and ponzu sauce. Topped with sesame seeds.",
    price: 17.0,
    deliveryTime: 25,
    rating: 4.5,
    reviewCount: 145,
    dietary: ["Gluten-Free"],
    category: "poke",
    image: "/images/food-poke.jpg",
    agentReasoning:
      "Tuna delivered twice daily, generous portions, and a house-made yuzu ponzu — freshest poke in the area.",
    platform: "doordash",
    costTiers: [
      { name: "Regular", price: 17.0, description: "Standard bowl" },
      {
        name: "Premium",
        price: 23.0,
        description: "Extra protein + mango + crispy onions",
      },
      {
        name: "Duo",
        price: 30.0,
        description: "Two bowls (mix and match)",
      },
    ],
  },
]

export const savedAddresses: SavedAddress[] = [
  { label: "Home", address: "123 Main Street, Apt 4B" },
  { label: "Work", address: "456 Market Street, Floor 12" },
  { label: "Gym", address: "789 Fitness Blvd" },
]

export const agentCheckoutSteps = [
  "Preparing your payment...",
  "Agent opening restaurant website...",
  "Adding items to cart...",
  "Agent entering payment details...",
  "Confirming order...",
]
