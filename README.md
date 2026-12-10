# 📚 Reading Wrapped

A pastel-purple reading app built from your Goodreads export: a Wrapped story, stats for any period, your full library, a yearly goal tracker and a data cleaner. Everything runs in the browser, and your CSV never leaves your device. No build step.

## Project structure
```
index.html            app shell
css/styles.css        all styling
js/app.js             data loading, stats, views, charts, story image
js/cleaner.js         data cleaner (finds skipped books, saves fixes)
manifest.webmanifest  lets you "Add to Home Screen" on your phone
icon.svg              app icon
package.json          optional: `npm run dev` serves it locally
```

## Use it
1. On Goodreads: **My Books c→ Import and export → Export Library**
2. Open the site and drop in the CSV
3. Pick a period (this month, last month, last 30 days, any year, all time) and use the bottom tabs:
   - **Wrapped**: scrollable story plus a 1080x1920 Instagram-story image
   - **Stats**: charts, best book (changeable) and the books of that period
   - **Library**: every book, with search, shelf filter and sorting
   - **Goal**: yearly goal with progress ring, pace and projection
   - **Clean**: finds books the stats skip and lets you fix them

## Why books go missing (and the Clean tab)
Period stats only count books on the **read** shelf with a valid **Date Read**. The Clean tab lists the rest by reason: no read date, unreadable or suspicious date, read date but wrong shelf, custom shelf (e.g. DNF), no page count, no rating and duplicates. Fix them inline or hide them. Fixes are stored on that device; use **Download cleaned CSV** to carry them to another device.

## Deploy
1. Create a GitHub repo and push this whole folder.
2. On [vercel.com/new](https://vercel.com/new) import the repo and click **Deploy** (framework: Other, no build command).
3. Open the `your-project.vercel.app` link on your phone and use **Add to Home Screen**.

## Notes
- Goodreads closed its public API in 2020, so the CSV export is the reliable way to get your data.
- Goodreads exports have no genres. **Fetch real genres** (Stats tab) looks them up on Open Library by ISBN; otherwise your shelves are used.
