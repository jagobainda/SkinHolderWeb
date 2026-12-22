<div align="center">

# SkinHolder Web

**Statistics for your Counter-Strike skins in the browser.**

[![Release](https://img.shields.io/github/v/release/jagobainda/SkinHolderWeb?color=a78bfa)](https://github.com/jagobainda/SkinHolderWeb/releases/latest)
![Node.js 24+](https://img.shields.io/badge/node.js-24%2B-60a5fa)
![Astro 7](https://img.shields.io/badge/astro-7-f97316)

<img src="docs/screenshot.png" alt="SkinHolder Web summary with the current portfolio value, profit and the price trend on Steam, CSFloat and Buff" width="900">

</div>

## What it does

SkinHolder Web turns the price records saved in your SkinHolder account into
statistics, with prices from Steam, CSFloat and Buff.

- **Portfolio**: current value against what you paid, biggest movers and how
  the value is spread across your items.
- **Records**: totals of every record and what changed since the previous one.
- **Account**: your activity, open sessions, password and account deletion.

The interface is in Spanish. The site is
[skinholder.jagoba.dev](https://skinholder.jagoba.dev). You need a SkinHolder
account, and the sign-in page explains how to request one.

## Development

With Node.js 24 and a local SkinHolderAPI for signing in:

```sh
npm ci
npm run dev
```

The defaults expect the API at `http://127.0.0.1:5071`; see
[.env.example](.env.example) to change them.

## Documentation

- [Development](.agents/development.md): commands, checks and project structure.
- [Testing](.agents/testing.md): unit and end-to-end tests with demo data.
