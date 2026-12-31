# Psalter Library

A study workspace for the Psalms in church history: reader, commentary, timeline, library, search and notes. It is separate from the Communications App and is published as a Claude artifact.

- `content.js`: everything written for this app (psalm guide, timeline, books, hymns, New Testament quotations, writers). Edit this to add or correct entries.
- `app.js`, `app.css`, `index.html`: the app. No build step.
- `build_data.py`: rebuilds `data/` (not kept in git, about 30 MB) from two public repositories, plus Calvin, Watts, Spurgeon and Maclaren from CCEL and Project Gutenberg:

```bash
git clone --depth 1 https://github.com/scrollmapper/bible_databases
git clone --depth 1 https://github.com/HistoricalChristianFaith/commentaries-database
mkdir later && cd later
for i in 08 09 10 11 12; do curl -o ca$i.txt https://www.ccel.org/ccel/c/calvin/calcom$i/cache/calcom$i.txt; done
for i in 42445 42488 44027; do curl -o ma$i.txt https://www.gutenberg.org/cache/epub/$i/pg$i.txt; done
curl -o sp.txt https://www.gutenberg.org/cache/epub/79723/pg79723.txt       # Spurgeon, Psalms 1 to 26
curl -o watts.txt https://www.gutenberg.org/cache/epub/13166/pg13166.txt
cd ..
python3 -I psalms/build_data.py bible_databases commentaries-database later
python3 -m http.server -d psalms    # then open http://localhost:8000
```

Commentary with no source link, and authors the collection marks as modern, are left out because they may still be in copyright. Cross references are from OpenBible.info (CC BY).
