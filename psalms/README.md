# Psalter Library

A study workspace for the Psalms in church history: reader, commentary, timeline, library, search and notes. It is separate from the Communications App and is published as a Claude artifact.

- `content.js`: everything written for this app (psalm guide, timeline, books, hymns, New Testament quotations, writers). Edit this to add or correct entries.
- `app.js`, `app.css`, `index.html`: the app. No build step.
- `build_data.py`: rebuilds `data/` (not kept in git, about 23 MB) from two public repositories:

```bash
git clone --depth 1 https://github.com/scrollmapper/bible_databases
git clone --depth 1 https://github.com/HistoricalChristianFaith/commentaries-database
python3 -I psalms/build_data.py bible_databases commentaries-database
python3 -m http.server -d psalms    # then open http://localhost:8000
```

Commentary with no source link, and authors the collection marks as modern, are left out because they may still be in copyright. Cross references are from OpenBible.info (CC BY).
