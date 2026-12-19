/* =====================================================================
   7 Years of Us - CONTENT  (everything you want to edit is in this file)
   ---------------------------------------------------------------------
   - Plain text only. Use "double quotes" around text. If your text has a
     double quote inside, write it as \"  (backslash + quote).
   - After editing, commit and push to GitHub: the APK is rebuilt for you.
   ===================================================================== */
var CONTENT = {

  /* ---- Passcode ------------------------------------------------------
     6 digits. Stored as a SHA-256 hash, not as plain text.
     Default code is our date in MMDDYY format: 123019
     To use another code, run:   node scripts/hash-passcode.js 123456
     and paste the printed hash below. (She can also change it inside the
     app: open the last page, tap "Change passcode".)                    */
  PASSCODE_HASH: "c66ae99df17bd685bbd5a667db108c6518bb2eac0e115919bc17ed8d9749f682",
  PASSCODE_HINT: "Hint: MMDDYY",

  /* ---- Theme song ----------------------------------------------------
     Put your MP3 at  www/assets/music/theme-song.mp3
     (keep it small, about 5 MB or less). Change the title shown here.   */
  SONG_LABEL: "Our Theme Song - [Insert Song Title Here]",
  SONG_FILE: "assets/music/theme-song.mp3",

  /* ---- Cover page dedication ---------------------------------------- */
  DEDICATION: [
    "Dear Lucky Joy,",
    "Seven years ago, a simple hello turned into the best story I will ever get to tell. This little scrapbook is my way of keeping every page of it safe, just for you.",
    "Thank you for being my Love, my Mahal, my favorite person in every year."
  ],
  DEDICATION_SIGN: "Always yours, Ejhay",

  /* ---- The 7 years ---------------------------------------------------
     Photos: put them in www/assets/images/ named year1-1.jpg, year1-2.jpg,
     year1-3.jpg ... year7-3.jpg (.jpg .jpeg .png .webp all work).
     You can ALSO add or change photos from inside the app: open a photo
     and tap "Change photo" (no rebuild needed, saved on that phone).
     note     = paragraphs of the handwritten story
     captions = text under each of the 3 polaroids
     tape / color / decor = decorations only (optional)                  */
  YEARS: [
    { range: "2019 - 2020", title: "Where It All Began",
      note: [
        "December 30, 2019. I did not know it yet, but that was the day my life quietly got brighter.",
        "Everything felt brand new: every message, every laugh, every little \"kumusta ka?\". Lucky Joy, you were my favorite hello from the very start."
      ],
      captions: ["Our first chapter", "Little moments", "Just the beginning"],
      tape: "rose", color: "#9F1239", decor: ["heart", "star", "squiggle"] },
    { range: "2020 - 2021", title: "Learning Each Other",
      note: [
        "This was the year we learned the small things: your favorite songs, the way you tell stories, what makes you laugh until you cannot breathe.",
        "Even on the quiet days, talking to you was the part I looked forward to most. Thank you for staying, Love."
      ],
      captions: ["Getting to know you", "Inside jokes", "Our little world"],
      tape: "mint", color: "#2F6F5E", decor: ["moon", "note", "flower"] },
    { range: "2021 - 2022", title: "Growing Together",
      note: [
        "We were growing up, and somehow we kept growing toward each other too.",
        "Through busy days, school stress and everything in between, you were my calm place, Mahal. I hope I was yours too."
      ],
      captions: ["Growing up", "Brave days", "Still us"],
      tape: "sun", color: "#C27A1A", decor: ["sun", "arrow", "heart"] },
    { range: "2022 - 2023", title: "Through Every Season",
      note: [
        "Some days were easy and some were hard, but every season felt softer with you in it.",
        "You taught me patience, kindness and how to say sorry properly. I am a better person because of you, Lucky Joy."
      ],
      captions: ["Rainy days", "Sunny days", "Every day"],
      tape: "sky", color: "#3B6EA8", decor: ["flower", "squiggle", "star"] },
    { range: "2023 - 2024", title: "Building Our Dreams",
      note: [
        "This was the year we started talking about the future like it was something we were already building together.",
        "Every dream sounds better when I say it out loud to you. I am cheering for you in everything, Love, always."
      ],
      captions: ["Big dreams", "Side by side", "Proud of you"],
      tape: "lilac", color: "#7B4F9D", decor: ["star", "moon", "arrow"] },
    { range: "2024 - 2025", title: "Choosing Each Other",
      note: [
        "Six years in, and I realized love is not only the butterflies. It is choosing you again on the ordinary days.",
        "I choose your messages, your voice, your laugh, your hand to hold. I would choose all of it again, Mahal."
      ],
      captions: ["Ordinary magic", "Always choosing you", "Home is you"],
      tape: "kraft", color: "#B4530A", decor: ["heart", "note", "sun"] },
    { range: "2025 - 2026", title: "Seven Years and Forever",
      note: [
        "Seven years. Seven chapters. One very lucky guy.",
        "Thank you, Lucky Joy, for every memory in this book and every one we have not made yet. The best pages are still ahead of us, Mahal."
      ],
      captions: ["Seven years", "Still falling", "Forever, Love"],
      tape: "rose", color: "#9F1239", decor: ["heart", "flower", "star"] }
  ],

  /* ---- "Things I love about you" sticky notes ------------------------
     short = text on the front, long = message on the back (tap to flip)
     color: yellow, pink, mint, sky, peach or lilac. Add/remove freely.  */
  REASONS: [
    { short: "Your laugh", long: "Your laugh is my favorite sound in the whole world, Mahal. It fixes any bad day in a second.", color: "yellow" },
    { short: "Your kindness", long: "You are gentle with everyone, even when you are tired. I learn how to be kind just by watching you.", color: "pink" },
    { short: "Your smile", long: "One smile from you and I forget what I was worried about. It is my favorite view, Love.", color: "mint" },
    { short: "You listen", long: "You really listen, even to my silly stories. Thank you for making me feel heard, Lucky Joy.", color: "sky" },
    { short: "Your strength", long: "You keep going even when things are heavy. I admire you more than I can write on a sticky note.", color: "peach" },
    { short: "Your voice", long: "Hearing your voice feels like coming home. Even a short call makes my whole day better.", color: "lilac" },
    { short: "Your patience", long: "You are patient with me, with my moods, with my jokes. Thank you for never giving up on us.", color: "yellow" },
    { short: "Your dreams", long: "I love how bravely you dream. I will always be the first one clapping when they come true.", color: "pink" },
    { short: "You are my best friend", long: "Before anything else, you are my best friend. Everything good between us started there.", color: "mint" },
    { short: "Your hugs", long: "Your hugs feel like the world finally slowed down. I wish I could keep every one of them.", color: "sky" },
    { short: "Your little habits", long: "The tiny things you do without noticing are the things I notice most. I love all of them, Mahal.", color: "peach" },
    { short: "You believe in me", long: "When I doubt myself you say \"kaya mo yan, Love\". Somehow that is always enough to start again.", color: "lilac" },
    { short: "Your goofy side", long: "Only I get to see your silliest side, and it is my favorite secret. Never stop being goofy with me.", color: "yellow" },
    { short: "Simply you", long: "You do not have to do anything special. Being you is already the best thing that happened to me.", color: "pink" }
  ],

  /* ---- The final letter (one string = one paragraph) ---------------- */
  LETTER_TO: "To my Mahal,",
  LETTER: [
    "Seven years ago I could not have imagined that one December day would turn into the biggest part of my life. Today I am writing this to say thank you, Lucky Joy, for every single page of it.",
    "Thank you for the laughs, for the patience, for the late conversations and for the quiet moments that meant more than words. Thank you for staying on the days I was hard to love.",
    "I do not know everything the future will bring, but I know that I want you in it. In every year, every chapter, every small ordinary day.",
    "Happy 7th Anniversary, Love. I love you more than this scrapbook could ever hold."
  ],
  LETTER_SIGN: "Forever yours, Ejhay",

  /* ---- First note on the board (shown once, can be deleted) --------- */
  WELCOME_NOTE: {
    sender: "Ejhay", chapter: 0, sticker: "heart",
    message: "Welcome to our little scrapbook, Mahal. Leave me a note whenever you want, I will read every single one. I love you.",
    created_at: "2026-12-01T20:00:00+08:00"
  }
};
