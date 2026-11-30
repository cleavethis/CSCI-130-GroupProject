# Word dataset

Two plain-text lists, one uppercase five-letter word per line, sorted, no duplicates.

| File | Words | Purpose |
|---|---|---|
| `allowed.txt` | 8,636 | Every word accepted as a guess. Includes all the answers. |
| `answers.txt` | 2,327 | Common words a target can be chosen from. |

## Sources

- **`allowed.txt`**: the five-letter entries of the ENABLE word list (`enable1.txt`), a public-domain Scrabble-style
  dictionary. Mirror used: https://github.com/dolph/dictionary (`enable1.txt`).
- **`answers.txt`**: the five-letter words that are in `popular.txt` from the same repository (ENABLE words that also
  appear in Wiktionary's TV/movie-script frequency lists, https://github.com/dolph/dictionary), narrowed by the rules below.
  The Wiktionary frequency data is CC BY-SA, so this attribution is part of the dataset citation.

## How the lists were cleaned

1. Lowercased, then kept only entries matching `^[a-z]{5}$`, de-duplicated and sorted.
2. Answers must also be in the ENABLE list, so every answer is a valid guess.
3. Answers drop plural-looking words that end in `s` (words ending in `ss`, `us` or `is` are kept).
4. Six offensive words were removed from the answers (they stay valid guesses): BITCH, CHINK, NAZIS, PENIS, PUSSY, WHORE.

`db/seed_words.php` re-validates and loads both files into the `words` table.
