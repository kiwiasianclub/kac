# Site lock ("coming soon" page)

While locked, everyone sees the "Website under construction" page
(client/public/coming-soon.html), except people who have opened the private
team link once on their browser. It is off by default.

## Lock

    openssl rand -hex 8        # prints a secret word, e.g. 3f9a1c0b7d2e4a68
    fly secrets set -a kiwiasianclub-web SITE_KEY=PASTE_THE_WORD_HERE

(Set the secret BEFORE deploying a new build, or the site is open until you do.)

Team link, to open once on each browser (lasts 30 days):

    https://www.kiwiasianclub.com/team-PASTE_THE_WORD_HERE

Keep the word to letters and numbers only. Anyone who has the link gets in,
so share it only with the exec team.

## Unlock

    fly secrets unset -a kiwiasianclub-web SITE_KEY

Both changes restart the web machine; no rebuild is needed.
/privacy, /assets/ and /logo.png stay public while locked.
The API (including the Stripe webhook) runs on a separate app and is not affected.
