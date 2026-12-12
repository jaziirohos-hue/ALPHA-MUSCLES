// Food database (values per 100 g, approximate USDA-style averages) and recipes.
// diet flags: v = vegetarian, vg = vegan, gf = gluten-free, df = dairy-free

const f = (id, name, cat, kcal, p, c, fat, serving, flags, allergens = []) =>
  ({ id, name, cat, kcal, p, c, f: fat, serving, flags, allergens });

export const FOODS = [
  // Protein
  f('chicken-breast', 'Chicken breast, cooked', 'protein', 165, 31, 0, 3.6, 150, ['gf', 'df']),
  f('chicken-thigh', 'Chicken thigh, cooked', 'protein', 209, 26, 0, 10.9, 150, ['gf', 'df']),
  f('turkey-mince', 'Turkey mince, lean, cooked', 'protein', 170, 27, 0, 7, 150, ['gf', 'df']),
  f('beef-lean', 'Lean beef steak, cooked', 'protein', 217, 30, 0, 10, 150, ['gf', 'df']),
  f('beef-mince-5', 'Beef mince 5% fat, cooked', 'protein', 174, 27, 0, 7, 150, ['gf', 'df']),
  f('salmon', 'Salmon, cooked', 'protein', 206, 22, 0, 13, 150, ['gf', 'df'], ['fish']),
  f('tuna-can', 'Tuna in water, canned', 'protein', 116, 26, 0, 1, 120, ['gf', 'df'], ['fish']),
  f('cod', 'Cod, cooked', 'protein', 105, 23, 0, 0.9, 150, ['gf', 'df'], ['fish']),
  f('shrimp', 'Shrimp, cooked', 'protein', 99, 24, 0.2, 0.3, 120, ['gf', 'df'], ['shellfish']),
  f('egg', 'Whole egg', 'protein', 143, 12.6, 0.7, 9.5, 50, ['v', 'gf', 'df'], ['egg']),
  f('egg-white', 'Egg whites', 'protein', 52, 11, 0.7, 0.2, 100, ['v', 'gf', 'df'], ['egg']),
  f('tofu', 'Tofu, firm', 'protein', 144, 17, 3, 9, 150, ['v', 'vg', 'gf', 'df'], ['soy']),
  f('tempeh', 'Tempeh', 'protein', 192, 20, 7.6, 11, 100, ['v', 'vg', 'df'], ['soy']),
  f('seitan', 'Seitan', 'protein', 370, 75, 14, 1.9, 80, ['v', 'vg', 'df'], ['gluten']),
  f('whey', 'Whey protein powder', 'protein', 400, 80, 8, 6, 30, ['v', 'gf'], ['dairy']),
  f('pea-protein', 'Pea protein powder', 'protein', 380, 80, 4, 6, 30, ['v', 'vg', 'gf', 'df']),
  f('greek-yogurt', 'Greek yogurt 0%', 'dairy', 59, 10, 3.6, 0.4, 170, ['v', 'gf'], ['dairy']),
  f('cottage-cheese', 'Cottage cheese, low fat', 'dairy', 72, 12, 3, 1, 150, ['v', 'gf'], ['dairy']),
  f('milk-semi', 'Milk, semi-skimmed', 'dairy', 47, 3.4, 4.8, 1.7, 250, ['v', 'gf'], ['dairy']),
  f('soy-milk', 'Soy milk, unsweetened', 'dairy', 33, 3.3, 0.6, 1.8, 250, ['v', 'vg', 'gf', 'df'], ['soy']),
  f('cheddar', 'Cheddar cheese', 'dairy', 403, 25, 1.3, 33, 30, ['v', 'gf'], ['dairy']),
  f('mozzarella-light', 'Mozzarella, light', 'dairy', 254, 24, 3, 16, 50, ['v', 'gf'], ['dairy']),

  // Carbohydrates
  f('white-rice', 'White rice, cooked', 'carb', 130, 2.7, 28, 0.3, 200, ['v', 'vg', 'gf', 'df']),
  f('brown-rice', 'Brown rice, cooked', 'carb', 123, 2.7, 25.6, 1, 200, ['v', 'vg', 'gf', 'df']),
  f('basmati-rice', 'Basmati rice, cooked', 'carb', 121, 3.5, 25, 0.4, 200, ['v', 'vg', 'gf', 'df']),
  f('oats', 'Rolled oats, dry', 'carb', 389, 16.9, 66, 6.9, 60, ['v', 'vg', 'df'], ['gluten']),
  f('pasta', 'Pasta, cooked', 'carb', 158, 5.8, 31, 0.9, 200, ['v', 'vg', 'df'], ['gluten']),
  f('wholewheat-pasta', 'Whole-wheat pasta, cooked', 'carb', 149, 6, 30, 1.7, 200, ['v', 'vg', 'df'], ['gluten']),
  f('potato', 'Potato, boiled', 'carb', 87, 1.9, 20, 0.1, 250, ['v', 'vg', 'gf', 'df']),
  f('sweet-potato', 'Sweet potato, baked', 'carb', 90, 2, 20.7, 0.2, 250, ['v', 'vg', 'gf', 'df']),
  f('quinoa', 'Quinoa, cooked', 'carb', 120, 4.4, 21, 1.9, 185, ['v', 'vg', 'gf', 'df']),
  f('wholegrain-bread', 'Whole-grain bread', 'carb', 247, 13, 41, 3.4, 40, ['v', 'vg', 'df'], ['gluten']),
  f('bagel', 'Plain bagel', 'carb', 257, 10, 50, 1.6, 100, ['v', 'vg', 'df'], ['gluten']),
  f('tortilla', 'Flour tortilla', 'carb', 312, 8, 52, 8, 60, ['v', 'vg', 'df'], ['gluten']),
  f('rice-cakes', 'Rice cakes', 'carb', 387, 8, 81, 2.8, 20, ['v', 'vg', 'gf', 'df']),
  f('granola', 'Granola', 'carb', 471, 10, 64, 20, 50, ['v', 'df'], ['gluten', 'nuts']),
  f('lentils', 'Lentils, cooked', 'carb', 116, 9, 20, 0.4, 200, ['v', 'vg', 'gf', 'df']),
  f('chickpeas', 'Chickpeas, cooked', 'carb', 164, 8.9, 27, 2.6, 150, ['v', 'vg', 'gf', 'df']),
  f('black-beans', 'Black beans, cooked', 'carb', 132, 8.9, 23.7, 0.5, 150, ['v', 'vg', 'gf', 'df']),
  f('kidney-beans', 'Kidney beans, cooked', 'carb', 127, 8.7, 22.8, 0.5, 150, ['v', 'vg', 'gf', 'df']),

  // Fruit
  f('banana', 'Banana', 'fruit', 89, 1.1, 22.8, 0.3, 120, ['v', 'vg', 'gf', 'df']),
  f('apple', 'Apple', 'fruit', 52, 0.3, 13.8, 0.2, 180, ['v', 'vg', 'gf', 'df']),
  f('blueberries', 'Blueberries', 'fruit', 57, 0.7, 14.5, 0.3, 100, ['v', 'vg', 'gf', 'df']),
  f('strawberries', 'Strawberries', 'fruit', 32, 0.7, 7.7, 0.3, 150, ['v', 'vg', 'gf', 'df']),
  f('orange', 'Orange', 'fruit', 47, 0.9, 11.8, 0.1, 150, ['v', 'vg', 'gf', 'df']),
  f('mango', 'Mango', 'fruit', 60, 0.8, 15, 0.4, 150, ['v', 'vg', 'gf', 'df']),
  f('dates', 'Medjool dates', 'fruit', 277, 1.8, 75, 0.2, 30, ['v', 'vg', 'gf', 'df']),

  // Vegetables
  f('broccoli', 'Broccoli', 'veg', 34, 2.8, 6.6, 0.4, 150, ['v', 'vg', 'gf', 'df']),
  f('spinach', 'Spinach', 'veg', 23, 2.9, 3.6, 0.4, 80, ['v', 'vg', 'gf', 'df']),
  f('mixed-salad', 'Mixed salad leaves', 'veg', 17, 1.3, 3, 0.2, 80, ['v', 'vg', 'gf', 'df']),
  f('bell-pepper', 'Bell pepper', 'veg', 31, 1, 6, 0.3, 120, ['v', 'vg', 'gf', 'df']),
  f('tomato', 'Tomato', 'veg', 18, 0.9, 3.9, 0.2, 120, ['v', 'vg', 'gf', 'df']),
  f('carrot', 'Carrot', 'veg', 41, 0.9, 9.6, 0.2, 100, ['v', 'vg', 'gf', 'df']),
  f('green-beans', 'Green beans', 'veg', 31, 1.8, 7, 0.2, 120, ['v', 'vg', 'gf', 'df']),
  f('zucchini', 'Zucchini', 'veg', 17, 1.2, 3.1, 0.3, 150, ['v', 'vg', 'gf', 'df']),
  f('asparagus', 'Asparagus', 'veg', 20, 2.2, 3.9, 0.1, 120, ['v', 'vg', 'gf', 'df']),
  f('onion', 'Onion', 'veg', 40, 1.1, 9.3, 0.1, 80, ['v', 'vg', 'gf', 'df']),
  f('mushrooms', 'Mushrooms', 'veg', 22, 3.1, 3.3, 0.3, 100, ['v', 'vg', 'gf', 'df']),

  // Fats
  f('avocado', 'Avocado', 'fat', 160, 2, 8.5, 14.7, 70, ['v', 'vg', 'gf', 'df']),
  f('olive-oil', 'Olive oil', 'fat', 884, 0, 0, 100, 10, ['v', 'vg', 'gf', 'df']),
  f('peanut-butter', 'Peanut butter', 'fat', 588, 25, 20, 50, 30, ['v', 'vg', 'gf', 'df'], ['peanuts']),
  f('almonds', 'Almonds', 'fat', 579, 21, 22, 50, 30, ['v', 'vg', 'gf', 'df'], ['nuts']),
  f('walnuts', 'Walnuts', 'fat', 654, 15, 14, 65, 30, ['v', 'vg', 'gf', 'df'], ['nuts']),
  f('chia-seeds', 'Chia seeds', 'fat', 486, 17, 42, 31, 15, ['v', 'vg', 'gf', 'df']),
  f('dark-chocolate', 'Dark chocolate 85%', 'fat', 600, 10, 22, 50, 20, ['v', 'gf'], ['dairy']),

  // Other
  f('honey', 'Honey', 'other', 304, 0.3, 82, 0, 20, ['v', 'gf', 'df']),
  f('hummus', 'Hummus', 'other', 166, 8, 14, 9.6, 50, ['v', 'vg', 'gf', 'df'], ['sesame']),
  f('protein-bar', 'Protein bar (average)', 'other', 360, 33, 35, 11, 60, ['v'], ['dairy', 'gluten']),
  f('orange-juice', 'Orange juice', 'other', 45, 0.7, 10.4, 0.2, 250, ['v', 'vg', 'gf', 'df']),
  f('salsa', 'Tomato salsa', 'other', 36, 1.5, 7, 0.2, 50, ['v', 'vg', 'gf', 'df']),
  f('soy-sauce', 'Soy sauce', 'other', 53, 8, 4.9, 0.6, 15, ['v', 'vg', 'df'], ['soy', 'gluten']),
];

export const FOOD_MAP = Object.fromEntries(FOODS.map((x) => [x.id, x]));

export const macrosFor = (foodId, grams) => {
  const food = FOOD_MAP[foodId];
  if (!food) return null;
  const k = grams / 100;
  return { kcal: Math.round(food.kcal * k), p: +(food.p * k).toFixed(1), c: +(food.c * k).toFixed(1), f: +(food.f * k).toFixed(1) };
};

const r = (id, name, meal, goal, minutes, ingredients, steps) => {
  const totals = ingredients.reduce((t, [fid, g]) => {
    const m = macrosFor(fid, g);
    return { kcal: t.kcal + m.kcal, p: t.p + m.p, c: t.c + m.c, f: t.f + m.f };
  }, { kcal: 0, p: 0, c: 0, f: 0 });
  const foods = ingredients.map(([fid]) => FOOD_MAP[fid]);
  const flags = ['v', 'vg', 'gf', 'df'].filter((fl) => foods.every((fd) => fd.flags.includes(fl)));
  const allergens = [...new Set(foods.flatMap((fd) => fd.allergens))];
  return { id, name, meal, goal, minutes, ingredients: ingredients.map(([food, grams]) => ({ food, grams })), steps,
    macros: { kcal: Math.round(totals.kcal), p: Math.round(totals.p), c: Math.round(totals.c), f: Math.round(totals.f) }, flags, allergens };
};

export const RECIPES = [
  r('alpha-oats', 'Alpha Power Oats', 'breakfast', 'muscle', 8, [['oats', 80], ['whey', 30], ['banana', 120], ['peanut-butter', 15], ['milk-semi', 200]],
    ['Cook oats with milk for 3–4 minutes.', 'Stir in whey off the heat.', 'Top with sliced banana and peanut butter.']),
  r('lean-scramble', 'Lean Egg-White Scramble', 'breakfast', 'fat_loss', 10, [['egg', 100], ['egg-white', 150], ['spinach', 60], ['mushrooms', 80], ['wholegrain-bread', 40]],
    ['Sauté spinach and mushrooms.', 'Add eggs and whites, scramble gently.', 'Serve with toast.']),
  r('yogurt-bowl', 'Berry Protein Yogurt Bowl', 'breakfast', 'fat_loss', 3, [['greek-yogurt', 250], ['blueberries', 100], ['chia-seeds', 10], ['honey', 10]],
    ['Add yogurt to a bowl.', 'Top with berries, chia and honey.']),
  r('tofu-scramble', 'Vegan Tofu Scramble Wrap', 'breakfast', 'muscle', 12, [['tofu', 200], ['bell-pepper', 80], ['spinach', 40], ['tortilla', 60], ['avocado', 50]],
    ['Crumble tofu into a hot pan with peppers.', 'Season with turmeric, salt and pepper; add spinach.', 'Wrap in a tortilla with avocado.']),
  r('pb-bagel', 'Mass-Gainer Bagel', 'breakfast', 'muscle', 4, [['bagel', 100], ['peanut-butter', 30], ['banana', 100], ['milk-semi', 300]],
    ['Toast the bagel and spread peanut butter.', 'Top with banana; serve with a glass of milk.']),

  r('chicken-rice', 'Classic Chicken, Rice & Broccoli', 'lunch', 'muscle', 25, [['chicken-breast', 200], ['basmati-rice', 250], ['broccoli', 150], ['olive-oil', 10]],
    ['Season and grill or pan-cook the chicken.', 'Cook rice; steam broccoli.', 'Drizzle with olive oil and serve.']),
  r('tuna-salad', 'High-Protein Tuna Salad', 'lunch', 'fat_loss', 10, [['tuna-can', 150], ['mixed-salad', 100], ['tomato', 120], ['chickpeas', 80], ['olive-oil', 7]],
    ['Combine leaves, tomato and chickpeas.', 'Top with tuna and dress with olive oil and lemon.']),
  r('beef-burrito-bowl', 'Lean Beef Burrito Bowl', 'lunch', 'muscle', 20, [['beef-mince-5', 180], ['brown-rice', 200], ['black-beans', 100], ['salsa', 60], ['avocado', 50]],
    ['Brown the mince with taco spices.', 'Layer rice, beans, beef, salsa and avocado.']),
  r('lentil-bowl', 'Lentil & Quinoa Power Bowl', 'lunch', 'muscle', 20, [['lentils', 200], ['quinoa', 150], ['spinach', 50], ['bell-pepper', 80], ['hummus', 50]],
    ['Warm lentils and quinoa.', 'Toss with spinach and peppers.', 'Top with hummus.']),
  r('turkey-wrap', 'Turkey & Veg Wrap', 'lunch', 'fat_loss', 10, [['turkey-mince', 130], ['tortilla', 60], ['mixed-salad', 50], ['tomato', 80], ['greek-yogurt', 50]],
    ['Cook turkey with seasoning.', 'Fill wrap with turkey, salad and tomato.', 'Use yogurt as a sauce.']),

  r('salmon-potato', 'Salmon, Sweet Potato & Asparagus', 'dinner', 'muscle', 30, [['salmon', 180], ['sweet-potato', 250], ['asparagus', 120]],
    ['Bake sweet potato wedges at 200°C for 25 min.', 'Add salmon and asparagus for the final 12–15 min.']),
  r('cod-veg', 'Lemon Cod with Green Beans', 'dinner', 'fat_loss', 20, [['cod', 220], ['potato', 200], ['green-beans', 150], ['olive-oil', 5]],
    ['Bake cod with lemon and herbs for 12–15 min.', 'Boil potatoes and green beans.', 'Finish with olive oil.']),
  r('steak-dinner', 'Steak, Potatoes & Peppers', 'dinner', 'muscle', 25, [['beef-lean', 200], ['potato', 300], ['bell-pepper', 120], ['olive-oil', 10]],
    ['Roast potatoes and peppers.', 'Sear the steak to your liking and rest 5 minutes.']),
  r('shrimp-stirfry', 'Shrimp Veggie Stir-Fry', 'dinner', 'fat_loss', 15, [['shrimp', 180], ['white-rice', 150], ['broccoli', 100], ['bell-pepper', 100], ['soy-sauce', 15]],
    ['Stir-fry vegetables on high heat.', 'Add shrimp and soy sauce, cook 3–4 min.', 'Serve over rice.']),
  r('tempeh-curry', 'Tempeh Chickpea Curry', 'dinner', 'muscle', 25, [['tempeh', 150], ['chickpeas', 120], ['spinach', 60], ['tomato', 150], ['basmati-rice', 200]],
    ['Simmer tomatoes with curry spices.', 'Add tempeh and chickpeas for 10 min.', 'Stir in spinach and serve with rice.']),
  r('chicken-pasta', 'Chicken Pesto-Free Pasta', 'dinner', 'muscle', 20, [['chicken-breast', 170], ['wholewheat-pasta', 220], ['zucchini', 120], ['tomato', 120], ['mozzarella-light', 30]],
    ['Cook pasta.', 'Pan-cook chicken with zucchini and tomato.', 'Toss together and top with mozzarella.']),

  r('shake', 'Post-Workout Recovery Shake', 'snack', 'muscle', 2, [['whey', 30], ['banana', 120], ['milk-semi', 300], ['oats', 30]],
    ['Blend everything with ice.']),
  r('cottage-berries', 'Cottage Cheese & Berries', 'snack', 'fat_loss', 2, [['cottage-cheese', 200], ['strawberries', 150]],
    ['Top cottage cheese with berries.']),
  r('rice-cake-stack', 'PB Rice Cake Stack', 'snack', 'muscle', 3, [['rice-cakes', 30], ['peanut-butter', 20], ['banana', 80]],
    ['Spread peanut butter on rice cakes and top with banana.']),
  r('vegan-shake', 'Vegan Berry Protein Shake', 'snack', 'fat_loss', 2, [['pea-protein', 30], ['blueberries', 100], ['soy-milk', 300]],
    ['Blend until smooth.']),
  r('apple-almonds', 'Apple & Almonds', 'snack', 'fat_loss', 1, [['apple', 180], ['almonds', 20]],
    ['Slice the apple and enjoy with almonds.']),
];

export const RECIPE_MAP = Object.fromEntries(RECIPES.map((x) => [x.id, x]));
