# FramePick

**Two takes. One product shot.** A browser-based review workspace for creators choosing between AI-generated clips for an online storefront.

[Open the studio](https://chi-9966.github.io/FramePick/) · [Read the shot study / 中文选片案例](https://chi-9966.github.io/FramePick/study.html)

![FramePick workspace with two synced SOLA product takes](assets/workspace.jpg)

## Try it in 30 seconds

1. Press **Space**, then drag the timeline toward the end. Look at the **S** in SOLA. Which clip would you use for a storefront hero? Which would you keep for a cutaway?
2. Score each take on product fidelity, motion quality and prompt match. Pick the better one and **Export review**. Unrated fields are not counted as zero.
3. Choose **Reuse settings** to revise a shot. Or open **New take**, change 5s to 10s and check how the estimate changes. Save a recipe to apply it when you **Import clips**.

**What runs locally?** The shared player, still-image motion preview, shot settings, scoring and JSON export. Generation happens in your chosen external tool; FramePick does not generate AI video, send files to a server or charge credits. Custom rates are for planning. Imported video files live only in the current browser tab. Export your review before refreshing. JSON contains settings, filenames, notes and scores, not video data.

## A controlled comparison, not a leaderboard

The two bundled silent SOLA clips are original 3D renders of the same scene: one push-in, one orbit. They help test the review workflow without pretending two models were run. See [the case study](study.html) for the decision and limitations. For a real model comparison, use identical inputs, prompt, duration and aspect ratio, import the outputs, record actual waiting time and credits, and score without looking at the price first. One pair of takes does not establish a general ranking.

An optional, shot-specific visibility check is included. With Python, OpenCV and NumPy available, run `python measure.py` from the root. Both clips start at a visible dark-letter span of 168 px. Across 120 frames each, the final spans are 212 px (push) and 139 px (orbit). Inspect the frames visually: span does not measure legibility or model accuracy.

The editable example rate uses the [Runway Gen-4.5 credit guide](https://help.runwayml.com/hc/en-us/articles/15124877443219-How-do-credits-work): 12 credits/second at the time of review. It is not a universal price or a live quote.

## Run offline

Download and unzip the repository, then open `index.html` in a current desktop browser. No installation, API keys or build steps required. MP4/H.264 is recommended. If local file access is restricted, run `python -m http.server 8000 --bind 127.0.0.1` in this directory and open http://127.0.0.1:8000/.

Built with HTML, CSS and JavaScript using AI-assisted development. The optional measurement script is independent of the studio.
