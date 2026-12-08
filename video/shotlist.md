# Shot list: Crier

Layout: **pitch** (1920x1080).
rec shots: film them in film.mjs as shots/<name>/, log ev() times, then set each shot's "t"/"to" in project.json.
anim shots: write anims/<name>.html (window.seek(t), keyed to window.CUES), then node render_anim.mjs <name>.

- **rec `landing`** (8s+): landing hero, notices flying into the inbox
  covers: "Today, when someone claims your quest or your savings round comes due, nothing tells you, so you end up checking every realm by hand."
- **rec `code`** (8s+): Notify snippet typing in the How it works tab
  covers: "With Crier, the realm makes one call, crier dot Notify, right where its state changes, and the notice lands in your inbox."
- **rec `sender`** (9s+): Verified sender tab, struck-through fake from line
  covers: "The sender can't fake who it is, because there's no from argument to pass; Crier reads the caller from cur dot Previous, which the VM sets."
- **rec `inbox`** (6s+): demo inbox in /app with trust badges on each notice
  covers: "So every notice carries a real package path, with a badge for official, named, community or wallet."
- **anim `deposit`** (8s+): sender locks deposit, notice stored, dismiss frees bytes, refund flows to reader
  covers: "The sender's transaction pays the storage deposit for the notice, and when you dismiss it, the chain refunds that deposit to you."
- **rec `demo`** (10s+): Try it section, dismissing notices, balance counting up
  covers: "I measured it on the Onyx testnet: a dismiss costs about seven thousand ugnot in gas and returns up to thirty-four thousand, so reading your mail leaves you ahead."
- **rec `activity`** (10s+): Activity page with events from realms that never imported Crier
  covers: "And since deployed source is readable on chain, the dashboard also labels events from realms that never imported Crier, four hundred and twenty-three of them so far."
