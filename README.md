# Shaadi Se Seva 🍛

**Winter wedding ka bacha hua khana, thand me bhuke logo tak.**

🔗 **Live Demo:** https://shaadi-se-seva.amplify.app/
🎥 **Demo Video:** https://youtu.be/K3kdbjKbaFs

## The Problem

Winter is wedding season in India. Every night, fresh food from weddings is thrown away, while people sleeping outside in the cold go hungry. The food exists, the people exist, they just never meet.

## The Solution

Shaadi Se Seva connects wedding hosts with NGOs and volunteers. A host posts leftover food in under a minute, and nearby volunteers can claim it before it expires.

## Features

- **Live Rescue Alert** — only shows food expiring in the next 4 hours, most urgent first, auto-rotating every 4 seconds
- **Live countdown timer** on every card, turns red under 1 hour
- **One-tap claim** so two volunteers do not rush to the same place
- **Direct call button** to talk to the host
- **Simple donation form** — food, servings, location, expiry, phone
- **Fully responsive**, works on any phone

## How It Works

1. Host fills the form after the wedding
2. Food appears instantly in the list
3. If it expires within 4 hours, it enters the Live Rescue Alert
4. A volunteer claims it and calls the host
5. Food reaches people instead of the dustbin

## Tech Stack

- HTML, CSS, JavaScript
- Supabase (PostgreSQL database)
- **AWS Amplify** (hosting and continuous deployment from GitHub)

## AWS Usage

The project is deployed on **AWS Amplify**, connected directly to this GitHub repository. Every push triggers an automatic build and deployment, so the live link always runs the latest version. The link is public, so any NGO or volunteer can open it without installing anything.

## The Hard Part

Hosts write expiry in plain words like `Within 2 Hours` or `Tonight, 11:30 PM`. I built a parser that understands these formats, converts them into real timestamps, and drives the countdown timers and the rescue box sorting from that.

## Future Scope

- WhatsApp alerts to nearby NGOs for urgent food
- Map view of available donations
- Photo upload by the host
- Volunteer leaderboard

## Built For

Winter Hacks, Bharat Builds Tour by WeMakeDevs x AWS ❄️
