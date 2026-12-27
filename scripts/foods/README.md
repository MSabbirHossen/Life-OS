# Food database

440 Bangladeshi, Saudi, fast and everyday foods with names in English, Bangla and Arabic, energy and macros per 100 g, a usual serving, and a photo. They feed the food search, the photo scanner and `GET /api/foods`.

```bash
node scripts/foods/build.mjs          # after changing anything here
node scripts/foods/build.mjs --check  # reports files that are out of date
node server/testFoods.js              # checks the data, the API and the search
```

The build writes `server/config/foodDatabase.js`, `server/config/foodPhotos.js`, `client/src/config/quickFoods.js` and `client/src/i18n/foodNames.js`. Do not edit those.

## Where the numbers come from

| `source` | Foods | Table |
| --- | --- | --- |
| `sfda` | 130 | Saudi Food and Drug Authority, [Saudi Food Composition Tables](https://www.sfda.gov.sa/sites/default/files/2026-04/SFCT-E.pdf), 2026 |
| `fctb` | 126 | INFS, University of Dhaka and FAO, [Food Composition Table for Bangladesh](https://www.fao.org/fileadmin/templates/food_composition/documents/FCT_10_2_14_final_version.pdf), 2013 |
| `usda` | 120 | USDA FoodData Central, [FNDDS 2021–2023, and SR Legacy for four foods](https://fdc.nal.usda.gov/download-datasets), public domain |
| `dhaka` | 7 | Mondol and Rahim, [Bioresearch Communications](https://banglajol.info/index.php/BRC/article/view/86760), 2026 |
| `calculated` | 57 | No table lists the dish. Worked out from its ingredients in `calculated.txt` |

`ref` is the page, code or id in that table.

- **Calculated dishes** use the FAO/INFOODS recipe method: the energy and macros of the raw ingredients, divided by the weight of the cooked dish. They stand for a usual recipe. A dish cooked with more oil has more.
- **Calories and macros** can differ a little. The Bangladeshi and Saudi tables also count 2 kcal per gram of fibre, which is not in the carbs.
- **Servings** are usual sizes, not measurements. For Saudi dishes without one, the recipe is divided by the number of adults the book says it feeds, kept between 150 and 500 g.
- **One correction:** the Saudi book prints page 157 as 477 kcal and 16 kJ. The macros give 114 kcal, which is 477 kJ, so 114 is used.
- No official table was found for Saudi chains such as Albaik, Herfy or Kudu, so they are not included.

## Files

- `saudi.txt`, `bangladeshi.txt`, `fast-food.txt`, `everyday.txt`, `calculated.txt`: the foods, one per line. The first lines say what each column is.
- `sources/`: the values copied from the tables above.
- `photos.json`: file, artist, licence and page of every photo in `client/public/foods/`. All are from Wikimedia Commons, cropped and made smaller, under CC0, public domain, CC BY or CC BY-SA. The app shows the credit next to the chosen food. Where no free photo of the food itself was found, a photo of a similar food is used and marked `similar`, and the app says so.

## API

Public and read-only. It needs no account.

- `GET /api/foods?q=biryani&cuisine=bangladeshi&limit=20&offset=0` gives `{ total, foods }`. `q` can be English, Bangla or Arabic. `cuisine` is `bangladeshi`, `saudi`, `fast-food` or `everyday`.
- `GET /api/foods/kacchi-biryani` gives one food.
