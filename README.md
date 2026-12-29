# DevNotes

DevNotes is an offline-first programming notes application built with HTML, CSS, and JavaScript.

It provides two different roles: **Admin and User**.

Admins have access to all features, including creating custom note categories, managing notes, adding rich-text content, code blocks and photos, managing offline storage, and importing/exporting JSON backups.

Users can browse and learn from my programming course notes in read-only mode.

If you would like to try all the features available in Admin mode, please contact me on Telegram: **@pyaesone_au**.Also can find admin name and psw inside code. 

To try DevNotes, visit: https://clonenote-app.vercel.app

## Features

-   Create custom note headers and categories
-   Create and organize notes
-   Add text, code, and image blocks
-   Rich-text formatting, headings, colors, highlights, and lists
-   Preview code syntax offline and copy code snippets
-   Search note titles, headers, text, code, captions, and photos
-   Light and dark themes
-   Responsive desktop and mobile navigation
-   IndexedDB storage for offline access
-   Export and import JSON backups
-   Progressive Web App (PWA) support
-   Read-only user mode and admin editing mode

## Project Structure

``` text
.
├── index.html        # Main notes application
├── admin.html        # Admin login page
├── script.js         # Application logic and UI behavior
├── db.js             # IndexedDB storage and backup operations
├── style.css         # Application styles
├── sw.js             # Service worker and offline caching
├── manifest.json     # PWA configuration
├── icon.svg          # Application icon
└── vercel.json       # Vercel routing and cache headers
```
